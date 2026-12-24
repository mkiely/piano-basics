import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Beam, Dot, Formatter, Fraction, Renderer, Stave, StaveNote, Voice, type RenderContext } from 'vexflow/bravura'
import type { Bar, Length } from '../music/rhythm.ts'
import { musicFonts } from './Staff.tsx'

export const makeNote = (length: Length, ink = 'var(--ink)') => {
  // A whole rest hangs from the second line down; everything else is centred on the middle line.
  const note = new StaveNote({ keys: [length === 'wr' ? 'd/5' : 'b/4'], duration: length, clef: 'treble', stemDirection: 1 })
  if (length.includes('d')) Dot.buildAndAttach([note], { all: true })
  note.setStyle({ fillStyle: ink, strokeStyle: ink })
  return note
}

/** Drawn at a fixed size, then scaled by CSS, so it prints the same whatever the screen. */
function Drawing({ width, height, label, className, draw }: { width: number; height: number; label?: string; className: string; draw: (ctx: RenderContext) => void }) {
  const host = useRef<HTMLSpanElement>(null)
  const [fonts, setFonts] = useState(false)
  useEffect(() => { void musicFonts.then(() => setFonts(true)) }, [])
  const latest = useRef(draw)
  latest.current = draw
  useLayoutEffect(() => {
    const el = host.current!
    el.replaceChildren()
    if (!fonts) return
    const renderer = new Renderer(el as unknown as HTMLDivElement, Renderer.Backends.SVG)
    renderer.resize(width, height)
    const ctx = renderer.getContext()
    ctx.setFillStyle('var(--ink)')
    ctx.setStrokeStyle('var(--ink)')
    latest.current(ctx)
    const svg = el.querySelector('svg')!
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
    svg.removeAttribute('width')
    svg.removeAttribute('height')
    svg.removeAttribute('style')
  }, [fonts, width, height])
  return <span ref={host} className={className} style={{ aspectRatio: `${width} / ${height}` }}
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />
}

/** One note or rest on a scrap of staff. Without the lines, whole and half rests look the same. */
export const Symbol = ({ length }: { length: Length }) => (
  <Drawing className="symbol" width={44} height={68} draw={(ctx) => {
    const stave = new Stave(0, -22, 44)
    stave.setStyle({ strokeStyle: 'var(--staff-line)' }).setContext(ctx).draw()
    const note = makeNote(length)
    note.setStave(stave).setContext(ctx)
    new Formatter().joinVoices([voice([note], 1, 4)]).format([voice([note], 1, 4)], 10)
    note.draw()
  }} />
)

const voice = (notes: StaveNote[], beats: number, value: number) =>
  new Voice({ numBeats: beats, beatValue: value }).setMode(Voice.Mode.SOFT).addTickables(notes)

/** One bar of music with what to count written underneath. */
export const BarExample = ({ bar }: { bar: Bar }) => (
  <Drawing className="bar-example" width={340} height={104} label={`A bar of ${bar.time}, counted ${bar.counts.join(' ')}`} draw={(ctx) => {
    const [beats, value] = bar.time.split('/').map(Number)
    const stave = new Stave(1, -14, 338).addClef('treble').addTimeSignature(bar.time)
    stave.setStyle({ strokeStyle: 'var(--staff-line)', fillStyle: 'var(--ink)' })
    stave.setContext(ctx).draw()
    const notes = bar.notes.map((l) => makeNote(l))
    const beams = Beam.generateBeams(notes, { stemDirection: 1, groups: [new Fraction(bar.beam ?? 1, bar.beam ? value : 4)] })
    const v = new Voice({ numBeats: beats, beatValue: value }).addTickables(notes)
    new Formatter().joinVoices([v]).formatToStave([v], stave)
    v.draw(ctx, stave)
    beams.forEach((b) => b.setStyle({ fillStyle: 'var(--ink)', strokeStyle: 'var(--ink)' }).setContext(ctx).draw())
    ctx.setFont('system-ui, sans-serif', 14, 'bold')
    notes.forEach((n, i) => {
      const text = bar.counts[i]
      ctx.fillText(text, n.getNoteHeadBeginX() + 6 - (text.length > 1 && !text.startsWith('(') ? 4 : ctx.measureText(text).width / 2), 98)
    })
  }} />
)
