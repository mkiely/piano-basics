import { memo, useLayoutEffect, useRef, type RefObject } from 'react'
import { Accidental, Beam, Dot, ModifierContext, Renderer, Stave, StaveNote, TickContext, TimeSignature, Tuplet, type RenderContext } from 'vexflow/bravura'
import { NEW_TIME, nameOf, type Sheet, type SheetMark, type Spacing } from '../music/sheet.ts'
import { position, vexKey, type StaffName } from '../music/theory.ts'
import { ACC, centredText } from './Staff.tsx'
import { GRAND_STEP, OUTER, type StaffLayout } from './staff-layout.ts'
import { useMusicFonts } from './useMusicFonts.ts'

/** Room to the left of a bar's first beat in its own drawing, in staff units. */
const LEFT = 80
const INK = 'var(--ink)'
/** A whole note is wider than a quarter note, and its middle has to cross the line on the beat too. */
const WHOLE = 2.4
/** Where rests sit: in the middle, or out of the way of another voice above or below. */
const REST: Record<StaffName, [string, string, string]> = { treble: ['b/4', 'f/5', 'e/4'], bass: ['d/3', 'a/3', 'g/2'] }

interface Props {
  /** Moved by the caller on every frame. */
  strip: RefObject<HTMLDivElement | null>
  sheet: Sheet
  spacing: Spacing
  layout: StaffLayout
  scale: number
  names: boolean
  /** The bars to draw, from `first` up to but not including `end`. */
  first: number
  end: number
}

/**
 * The bars of a piece near the line, in one long strip without the staff. Each is drawn once, when it is about to come into view, because
 * a whole piece would take too long and too much memory.
 */
export function PieceNotes({ strip, first, end, ...props }: Props) {
  const { sheet, spacing, layout, scale } = props
  const fonts = useMusicFonts()
  return (
    <div ref={strip} className="scroll-notes piece-notes" style={{ height: layout.height * scale }} aria-hidden="true">
      {fonts && sheet.bars.slice(first, end).map((bar, i) => (
        <div key={first + i} style={{ left: (spacing.x(bar.at) - LEFT) * scale }}><BarNotes {...props} index={first + i} /></div>
      ))}
    </div>
  )
}

const BarNotes = memo(function BarNotes({ sheet, spacing, layout, scale, names, index }: Omit<Props, 'strip' | 'first' | 'end'> & { index: number }) {
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = host.current!
    el.replaceChildren()
    const { clef, bars, steps, stepsAt } = sheet
    const { top, height } = layout
    const bar = bars[index]
    const end = bar.at + bar.lasts
    const xAt = (at: number) => LEFT + spacing.x(at) - spacing.x(bar.at)
    const width = xAt(end) + 10
    const renderer = new Renderer(el, Renderer.Backends.SVG)
    renderer.resize(width * scale, height * scale)
    const ctx = renderer.getContext()
    ctx.scale(scale, scale)
    ctx.setFillStyle(INK)
    ctx.setStrokeStyle(INK)
    const yOf = { treble: top, bass: top + (clef === 'grand' ? GRAND_STEP : 0) }
    // Only for the height of each note. The lines are drawn once, behind, and stand still.
    const stave = (kind: StaffName) => new Stave(0, yOf[kind] - 40, width).setContext(ctx)
    const kinds: StaffName[] = clef === 'grand' ? ['treble', 'bass'] : [clef]
    const tall = clef === 'grand' ? GRAND_STEP + 40 : 40
    const line = xAt(bar.at) - spacing.before[index]
    if (index > 0) {
      ctx.fillRect(line - 0.5, top, 1, tall)
      centredText(ctx, String(bar.number), line, top - 5, 8, 'var(--soft)')
    }
    if (index === bars.length - 1) {
      const last = xAt(end)
      ctx.fillRect(last - (sheet.ends ? 6 : 1), top, 1, tall)
      if (sheet.ends) ctx.fillRect(last - 3, top, 3, tall)
    }
    /** The middle of the space between the bar lines. */
    const middle = (line + (index + 1 < bars.length ? xAt(end) - spacing.before[index + 1] : xAt(end))) / 2

    for (const kind of kinds) {
      const on = stave(kind)
      if (index > 0 && bar.newTime) {
        const time = new TimeSignature(bar.time.join('/'))
        time.setStave(on)
        time.drawAt(ctx, on, line + (NEW_TIME - time.getWidth()) / 2 + 2)
      }
      const marks = bar.marks.filter((m) => m.staff === kind)
      const drawn = new Map<SheetMark, StaveNote>()
      for (const at of new Set(marks.map((m) => m.at))) {
        // Voices that sound together are placed together, so that VexFlow keeps their notes and accidentals apart.
        const together = marks.filter((m) => m.at === at).map((m) => {
          const vex = make(m)
          drawn.set(m, vex)
          return vex.setStave(on).setContext(ctx) as StaveNote
        })
        const signs = new ModifierContext()
        const tick = new TickContext()
        for (const vex of together) {
          vex.addToModifierContext(signs)
          tick.addTickable(vex)
        }
        tick.preFormat()
        tick.setX(0)
        const here = marks.filter((m) => m.at === at)
        const x = here.every((m) => m.whole) ? middle : xAt(at)
        const wide = here[0].length.startsWith('w') ? WHOLE : 0
        tick.setX(x - Math.min(...together.map((v) => v.getNoteHeadBeginX())) - 6 - wide)
      }
      const groups = (by: (m: SheetMark) => number | undefined) => {
        const found = new Map<number, SheetMark[]>()
        for (const m of marks) if (by(m) !== undefined) found.set(by(m)!, [...(found.get(by(m)!) ?? []), m])
        return [...found.values()]
      }
      // A beam changes the stems, so it comes before its notes are drawn.
      const beams = groups((m) => m.beam).filter((g) => g.length > 1).map((g) => new Beam(g.map((m) => drawn.get(m)!)))
      drawn.forEach((vex) => vex.draw())
      beams.forEach((b) => b.setContext(ctx).draw())
      for (const g of groups((m) => m.tuplet?.id)) {
        const joined = g.length > 1 && g.every((m) => m.beam && m.beam === g[0].beam)
        new Tuplet(g.map((m) => drawn.get(m)!), { numNotes: g[0].tuplet!.count, bracketed: !joined, location: (g.find((m) => m.notes.length) ?? g[0]).stem }).setContext(ctx).draw()
      }
      for (const m of marks) m.notes.forEach(({ note, tied, tie }, i) => {
        const y = yOf[kind] + (OUTER[kind].top - position(note)) * 5
        // In a chord the upper ties curve up and the lower ones down.
        const up = m.notes.length > 1 ? i >= m.notes.length / 2 : m.stem < 0
        // Into a bar that isn't played, only the beginning is drawn.
        if (tie) drawTie(ctx, xAt(m.at) + 8, m.at + m.lasts < sheet.total - 0.001 ? xAt(m.at + m.lasts) - 8 : xAt(m.at) + 26, y, up)
        if (tied && m.at === 0) drawTie(ctx, xAt(0) - 24, xAt(0) - 8, y, up)
      })
    }
    if (names) stepsAt.forEach((at, i) => { if (at >= bar.at && at < end) centredText(ctx, nameOf(steps[i]), xAt(at), 13, 9, INK) })
  }, [sheet, spacing, layout, scale, names, index])
  return <div ref={host} />
})

function make({ notes, length, staff, stem, shares }: SheetMark): StaveNote {
  if (!notes.length) {
    const rest = new StaveNote({ keys: [REST[staff][shares ? (stem > 0 ? 1 : 2) : 0]], duration: `${length}r`, clef: staff, stemDirection: stem })
    addDots(rest, length)
    return rest.setStyle({ fillStyle: INK, strokeStyle: INK }) as StaveNote
  }
  const sorted = [...notes].sort((a, b) => position(a.note) - position(b.note))
  const vex = new StaveNote({ keys: sorted.map((n) => vexKey(n.note)), duration: length, clef: staff, stemDirection: stem })
  addDots(vex, length)
  vex.setLedgerLineStyle({ strokeStyle: INK, lineWidth: 1 })
  sorted.forEach(({ note, accidental }, i) => { if (accidental) vex.addModifier(new Accidental(ACC[note.alter]), i) })
  return vex.setStyle({ fillStyle: INK, strokeStyle: INK }) as StaveNote
}

const addDots = (vex: StaveNote, length: string) => { for (const _ of length.match(/d/g) ?? []) Dot.buildAndAttach([vex], { all: true }) }

/** Drawn here and not by VexFlow, because the note it leads to may be in a bar that isn't drawn yet. */
function drawTie(ctx: RenderContext, from: number, to: number, y: number, up: boolean) {
  const by = up ? -1 : 1
  const [start, middle] = [y + by * 6, (from + to) / 2]
  const bend = Math.min(10, 5 + (to - from) / 30)
  ctx.beginPath()
  ctx.moveTo(from, start)
  ctx.quadraticCurveTo(middle, start + by * bend, to, start)
  ctx.quadraticCurveTo(middle, start + by * (bend + 3), from, start)
  ctx.closePath()
  ctx.fill()
}
