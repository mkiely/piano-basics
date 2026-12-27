import { useLayoutEffect, useRef, type RefObject } from 'react'
import { Beam, Renderer, Stave, StaveNote, StaveTie, TickContext, type RenderContext } from 'vexflow/bravura'
import type { Clef, Step } from '../music/lessons.ts'
import type { Timing } from '../music/pace.ts'
import { lengthFor, score, type Written } from '../music/score.ts'
import { signature, type KeyName } from '../music/signatures.ts'
import { chordInWords, fullName, position } from '../music/theory.ts'
import { centredText, chordText, placeNote, sizeWithin, WORDS } from './Staff.tsx'
import { GRAND_STEP, type StaffLayout } from './staff-layout.ts'
import { useMusicFonts } from './useMusicFonts.ts'

/** Room before the first note for its accidental, in staff units. */
export const BEFORE = 40
/** Widest name of a chord, which is at least 74 units from the next. */
const WIDEST = 70
/** An accidental is repeated for a note seen again after this many steps, since the first may have scrolled away. */
const REMEMBER = 6

interface Props {
  /** Moved by the caller on every frame. */
  strip: RefObject<HTMLDivElement | null>
  clef: Clef
  music: KeyName
  steps: Step[]
  /** Whether each step was heard. Undefined until it is known. */
  marks: (boolean | undefined)[]
  names: boolean
  /** Write the labels of chords in words. */
  spellOut: boolean
  layout: StaffLayout
  scale: number
  time: Timing
  /** Staff units from one beat to the next. */
  perBeat: number
  /** Staff units from a bar line to the note after it. */
  before: number
}

/** All the notes of a lesson and bar lines in one long line, without the staff. Drawn once and then only moved, since drawing is slow. */
export function ScrollNotes({ strip, clef, music, steps, marks, names, spellOut, layout, scale, time, perBeat, before }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const fonts = useMusicFonts()

  const { top, height } = layout
  const width = BEFORE * 2 + perBeat * time.total
  useLayoutEffect(() => {
    const el = host.current!
    el.replaceChildren()
    if (!fonts) return
    const renderer = new Renderer(el, Renderer.Backends.SVG)
    renderer.resize(width * scale, height * scale)
    const ctx = renderer.getContext()
    ctx.scale(scale, scale)
    // Beams and ties ignore a style of their own.
    ctx.setFillStyle(INK)
    ctx.setStrokeStyle(INK)
    // Only for the height of each note. The lines are drawn once, behind, and stand still.
    const stave = (y: number) => new Stave(0, y, width).setContext(ctx)
    const staves = { treble: stave(top - 40), bass: stave(top - 40 + (clef === 'grand' ? GRAND_STEP : 0)) }
    const xAt = (beat: number) => BEFORE + beat * perBeat
    if (time.drawBars) drawBars(ctx, time, xAt, before, top, clef === 'grand' ? GRAND_STEP + 40 : 40)

    const last = new Map<number, { alter: number; at: number }>()
    const barOf = (i: number) => Math.floor(time.at[i] / time.bar)
    // A note's accidental depends on the ones before it on either staff, so work them out in order first.
    const accidentals = steps.map((step, i) => new Map(step.notes.map((n) => {
      const plain = signature[music][n.letter] ?? 0
      const seen = last.get(position(n))
      last.set(position(n), { alter: n.alter, at: i })
      return [n.midi, n.alter !== plain || (!!seen && seen.alter !== n.alter && (barOf(seen.at) === barOf(i) || i - seen.at <= REMEMBER))]
    })))
    const written = score(clef, steps, time)
    for (const rest of written.filter((w) => w.step === undefined)) {
      const { staff, at, beats, empty } = rest
      const vex = new StaveNote({ keys: [REST[staff]], duration: `${empty ? 'w' : lengthFor(beats)}r`, clef: staff })
      vex.setStyle({ fillStyle: 'var(--ink)', strokeStyle: 'var(--ink)' })
      vex.setStave(staves[staff]).setContext(ctx)
      const tick = new TickContext()
      tick.addTickable(vex).preFormat()
      tick.setX(0)
      tick.setX((empty ? xAt(at + beats / 2) - before : xAt(at)) - vex.getNoteHeadBeginX() - 6)
      vex.draw()
    }

    const chordWords = spellOut && !names ? steps.flatMap((s) => (s.label && chordInWords(s.label)) || []) : []
    const wordSize = chordWords.length ? sizeWithin(ctx, chordWords, WORDS, WIDEST) : WORDS
    /** The first of two eighth notes in the same beat, waiting for the second. */
    let first: { written: Written; vex: StaveNote; group: SVGGElement } | undefined
    steps.forEach((step, i) => {
      const x = xAt(time.at[i])
      const group = ctx.openGroup('step') as SVGGElement
      group.dataset.step = String(i)
      const tied = new Map<string, StaveNote>()
      for (const w of written.filter((o) => o.step === i)) {
        const length = lengthFor(w.beats)
        const place = xAt(w.at) - (length.startsWith('w') ? WHOLE : 0)
        const vex = placeNote(ctx, staves[w.staff], w.staff, w.notes, length, place, w.notes.map((n) => !w.tied && accidentals[i].get(n.midi)!), w.notes.map(() => INK), INK)
        const pair = first && first.written.staff === w.staff && w.beats === 0.5 && first.written.at === w.at - 0.5 && w.at % 1 === 0.5 && beamable(first.written, w) ? first : undefined
        if (pair) {
          // Drawn only now, because a beam decides the stems of both.
          const beam = new Beam([pair.vex, vex], true)
          vex.draw()
          beam.setContext(ctx).draw()
          drawInto(ctx, pair.group, () => pair.vex.draw())
        } else if (w.beats === 0.5 && w.at % 1 === 0 && pairFollows(w)) first = { written: w, vex, group }
        else vex.draw()
        if (pair) first = undefined
        const from = tied.get(w.staff)
        if (from) {
          const all = w.notes.map((_, n) => n)
          new StaveTie({ firstNote: from, lastNote: vex, firstIndexes: all, lastIndexes: all }).setContext(ctx).draw()
        }
        tied.set(w.staff, vex)
      }
      const text = names ? step.notes.map(fullName).join(' ') : step.label
      const words = spellOut && !names && text ? chordInWords(text) : undefined
      if (words) chordText(ctx, words, x, wordSize, INK)
      else if (text) centredText(ctx, text, x, 13, names && step.notes.length > 2 ? 9 : 12, INK)
      ctx.closeGroup()
    })

    function pairFollows(w: Written) {
      const next = written.find((o) => o.staff === w.staff && o.at === w.at + 0.5)
      return !!next && next.step !== undefined && next.beats === 0.5 && beamable(w, next)
    }
  }, [fonts, clef, music, steps, names, spellOut, scale, time, perBeat, before, top, height, width])

  // Colours change without drawing again.
  useLayoutEffect(() => {
    host.current!.querySelectorAll<SVGGElement>('[data-step]').forEach((g) => {
      const heard = marks[Number(g.dataset.step)]
      if (heard === undefined) delete g.dataset.mark
      else g.dataset.mark = heard ? 'heard' : 'missed'
    })
  }, [marks, fonts, clef, music, steps, names, spellOut, scale, time, perBeat, before, top, height, width])

  return <div ref={strip} className="scroll-notes" aria-hidden="true"><div ref={host} /></div>
}
const INK = 'var(--note, var(--ink))'
/** `drawNote` centres a quarter note. A whole note is wider, and its middle has to cross the line on the beat too. */
const WHOLE = 2.4
/** Where a rest sits on each staff: the middle line. */
const REST = { treble: 'b/4', bass: 'd/3' }

/** Notes far apart would need such long stems that they could leave the drawing, so those keep their flags. */
const beamable = (a: Written, b: Written) => {
  const all = [...a.notes, ...b.notes].map(position)
  return Math.max(...all) - Math.min(...all) <= 4
}

/** Draw into a group that has already been closed. */
function drawInto(ctx: RenderContext, group: SVGGElement, draw: () => void) {
  const made = ctx.openGroup() as SVGGElement
  draw()
  ctx.closeGroup()
  group.append(made)
}

function drawBars(ctx: RenderContext, { bar, total }: Timing, xAt: (beat: number) => number, before: number, top: number, height: number) {
  ctx.save()
  ctx.setFillStyle('var(--ink)')
  for (let at = bar; at < total; at += bar) ctx.fillRect(xAt(at) - before - 0.5, top, 1, height)
  // The end: a thin line and a thick one.
  const end = xAt(total) - before
  ctx.fillRect(end - 6, top, 1, height)
  ctx.fillRect(end - 3, top, 3, height)
  ctx.restore()
}
