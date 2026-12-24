import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Beam, Formatter, Fraction, Renderer, Stave, Voice } from 'vexflow/bravura'
import { fraction, type Length } from '../music/rhythm.ts'
import type { Mark } from '../music/tapping.ts'
import { makeNote } from './Rhythm.tsx'
import { musicFonts } from './Staff.tsx'

/** Sizes in staff units. */
const BAR = 150
const LEAD = 48
const LINE = 84
/** From the top of a line of music to its staff, which leaves room for stems. */
const ABOVE = -4
const LARGEST = 3

interface Props { bars: Length[][]; beatsPerBar: number; marks: (Mark | undefined)[]; width: number; height: number }

/** A rhythm on one line, without pitches. It stays still, and only the colours of the notes change. */
export function TapNotes({ bars, beatsPerBar, marks, width, height }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [fonts, setFonts] = useState(false)
  useEffect(() => { void musicFonts.then(() => setFonts(true)) }, [])

  /** As many bars on each line as makes the music largest. */
  const { each, scale } = [1, 2, 4].map((n) => ({
    each: n, scale: Math.min(LARGEST, width / (LEAD + n * BAR + 2), height / (LINE * Math.ceil(bars.length / n))),
  })).reduce((a, b) => (b.scale > a.scale ? b : a))
  const lines = Math.ceil(bars.length / each)

  useLayoutEffect(() => {
    const el = host.current!
    el.replaceChildren()
    if (!fonts) return
    const renderer = new Renderer(el, Renderer.Backends.SVG)
    renderer.resize((LEAD + each * BAR + 2) * scale, LINE * lines * scale)
    const ctx = renderer.getContext()
    ctx.scale(scale, scale)
    ctx.setFillStyle('var(--ink)')
    ctx.setStrokeStyle('var(--ink)')
    let struck = 0
    bars.forEach((lengths, i) => {
      const [line, place] = [Math.floor(i / each), i % each]
      const y = line * LINE + ABOVE
      const stave = new Stave(1 + (place ? LEAD + place * BAR : 0), y, BAR + (place ? 0 : LEAD), { leftBar: place > 0 || i === 0 })
      // Only the middle line, since there is no pitch to read. Bar lines keep their full height.
      stave.setConfigForLines([0, 1, 2, 3, 4].map((n) => ({ visible: n === 2 })))
      if (!place) stave.addClef('percussion')
      if (!i) stave.addTimeSignature(`${beatsPerBar}/4`)
      if (i === bars.length - 1) stave.setEndBarType(3)
      stave.setStyle({ strokeStyle: 'var(--ink)', fillStyle: 'var(--ink)' })
      if (!place) stave.setNoteStartX(1 + LEAD + 10)
      stave.setContext(ctx).draw()
      const notes = lengths.map((l) => makeNote(l, 'var(--note, var(--ink))'))
      const beams = Beam.generateBeams(notes, { stemDirection: 1, groups: [new Fraction(1, 4)] })
      const voice = new Voice({ numBeats: beatsPerBar, beatValue: 4 }).addTickables(notes)
      new Formatter().joinVoices([voice]).format([voice], BAR - 30)
      voice.setStave(stave)
      // Placed by their time, so that equal lengths look equal wherever they are.
      let at = 0
      notes.forEach((note, n) => {
        const group = ctx.openGroup('tap') as SVGGElement
        note.setStave(stave).setContext(ctx)
        const x = 1 + LEAD + place * BAR + 16 + (at / beatsPerBar) * (BAR - 20)
        note.getTickContext().setX(note.getTickContext().getX() + x - note.getNoteHeadBeginX())
        note.draw()
        if (!lengths[n].endsWith('r')) {
          group.dataset.tap = String(struck++)
          ctx.save()
          ctx.setFont('system-ui, sans-serif', 14, 'bold')
          ctx.fillText('-', x + 6, y + 80)
          ctx.restore()
        }
        ctx.closeGroup()
        at += fraction(lengths[n]) * 4
      })
      beams.forEach((b) => b.setContext(ctx).draw())
    })
  }, [fonts, bars, beatsPerBar, each, lines, scale])

  useLayoutEffect(() => {
    host.current!.querySelectorAll<SVGGElement>('[data-tap]').forEach((g) => {
      const mark = marks[Number(g.dataset.tap)]
      if (mark) g.dataset.mark = mark
      else delete g.dataset.mark
      const sign = g.lastElementChild!
      // Signs as well, so that the colours aren't needed. Words don't fit under eighth notes.
      sign.textContent = mark ? SIGNS[mark] : ''
    })
  }, [marks, fonts, bars, beatsPerBar, each, lines, scale])

  const spoken = bars.map((b, i) => `bar ${i + 1}: ${b.map((l) => NAMES[l] ?? l).join(', ')}`).join('; ')
  return <div ref={host} className="tap-notes" role="img" aria-label={`Rhythm in ${beatsPerBar}/4. ${spoken}`} />
}
/** An arrow points to the side of the beat that the tap was on. */
const SIGNS: Record<Mark, string> = { good: '', early: '←', late: '→', missed: '×' }
const NAMES: Partial<Record<Length, string>> = { w: 'whole', hd: 'dotted half', h: 'half', q: 'quarter', 8: 'eighth', qr: 'quarter rest', hr: 'half rest' }
