import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Accidental, ModifierContext, Renderer, Stave, StaveConnector, StaveNote, TickContext, type RenderContext } from 'vexflow/bravura'
import type { Clef, Step } from '../music/lessons.ts'
import { references } from '../music/references.ts'
import { signature, type KeyName } from '../music/signatures.ts'
import { fullName, pitchName, position, vexKey, type Note } from '../music/theory.ts'

export type Mark = 'todo' | 'current' | 'clean' | 'missed'
interface Props {
  clef: Clef
  music: KeyName
  steps: Step[]
  marks?: Mark[]
  /** Steps to put a small "take care" mark under. */
  careful?: boolean[]
  /** Notes of the current step already heard. */
  present?: number[]
  wrong?: Note | null
  names?: boolean
  labels?: boolean
  /** Label a few lines and spaces after the clef. Takes `REFERENCE_WIDTH` more before the first note. */
  showReferences?: boolean
  scale?: number
  layout: StaffLayout
  /** Width in pixels. Measured from the page when left out. */
  width?: number
  label?: string
}

export const musicFonts = Promise.all([document.fonts.load('30px Bravura'), document.fonts.load('14px Academico')]).catch(() => {})
const ACC: Record<number, string> = { [-1]: 'b', 0: 'n', 1: '#' }

// Drawn as CSS variables, so the music follows the theme without being redrawn.
const colours = { ink: 'var(--ink)', line: 'var(--staff-line)', good: 'var(--good)', bad: 'var(--bad)', tint: 'var(--tint)', felt: 'var(--felt)', soft: 'var(--soft)' }

/** Space taken by the clef and key signature before the first note, in staff units. */
export const leadIn = (music: KeyName) => 62 + Object.keys(signature[music]).length * 11

export const REFERENCE_WIDTH = 20

export interface StaffLayout { top: number; height: number }

// Staff positions (see `position`) of the outer lines.
const TREBLE = { top: 38, bottom: 30 }
const BASS = { top: 26, bottom: 18 }
const STAFF_HEIGHT = 40
/** From the top line of the treble staff to the top line of the bass staff. */
const GRAND_STEP = 98

/** Smallest height that fits every note in the exercise, in staff units. */
export function staffLayout(clef: Clef, steps: Step[], text: boolean): StaffLayout {
  const all = steps.flatMap((s) => s.notes.map(position))
  const upper = clef === 'bass' ? BASS : TREBLE
  const lower = clef === 'treble' ? TREBLE : BASS
  const top = Math.max(22, (Math.max(...all) - upper.top) * 5 + 12) + (text ? 18 : 0)
  const bottom = Math.max(24, (lower.bottom - Math.min(...all)) * 5 + 12)
  return { top, height: top + (clef === 'grand' ? GRAND_STEP : 0) + STAFF_HEIGHT + bottom }
}

export function Staff({ clef, music, steps, marks, careful, present = [], wrong, names, labels, showReferences, scale = 1, layout, width: given, label }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [measured, setMeasured] = useState(0)
  const width = given ?? measured
  const [fonts, setFonts] = useState(false)

  useEffect(() => { void musicFonts.then(() => setFonts(true)) }, [])
  useLayoutEffect(() => {
    if (given !== undefined) return
    const el = host.current!
    const observer = new ResizeObserver(([e]) => setMeasured(Math.floor(e.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [given])

  const { top, height } = layout
  useLayoutEffect(() => {
    const el = host.current!
    el.replaceChildren()
    if (!width || !fonts) return
    const renderer = new Renderer(el, Renderer.Backends.SVG)
    renderer.resize(width, height * scale)
    const ctx = renderer.getContext()
    ctx.scale(scale, scale)
    ctx.setFillStyle(colours.ink)
    ctx.setStrokeStyle(colours.ink)

    const w = width / scale
    const inset = clef === 'grand' ? 18 : 2
    const staves: Partial<Record<'treble' | 'bass', Stave>> = {}
    const addStave = (kind: 'treble' | 'bass', y: number) => {
      const s = new Stave(inset, y, w - inset - 2)
      s.addClef(kind)
      if (Object.keys(signature[music]).length) s.addKeySignature(music)
      s.setStyle({ strokeStyle: colours.line, fillStyle: colours.ink })
      s.setContext(ctx)
      staves[kind] = s
    }
    // VexFlow leaves 40 units above the top line.
    if (clef !== 'bass') addStave('treble', top - 40)
    if (clef !== 'treble') addStave('bass', top - 40 + (clef === 'grand' ? GRAND_STEP : 0))

    const lead = leadIn(music) + inset + (showReferences ? REFERENCE_WIDTH : 0)
    const column = (w - lead - 8) / steps.length
    const xAt = (i: number) => lead + column * (i + 0.5)
    const current = marks?.indexOf('current') ?? -1
    if (current >= 0) {
      ctx.save()
      ctx.setFillStyle(colours.tint)
      const band = Math.min(column, 66)
      ctx.fillRect(xAt(current) - band / 2, 0, band, height)
      ctx.restore()
    }
    Object.values(staves).forEach((s) => s.draw())
    if (staves.treble && staves.bass)
      for (const type of ['brace', 'singleLeft'] as const)
        new StaveConnector(staves.treble, staves.bass).setType(type).setContext(ctx).draw()

    if (showReferences)
      for (const kind of ['treble', 'bass'] as const)
        if (staves[kind])
          for (const n of references(kind, clef, music)) {
            const y = top + (kind === 'bass' && clef === 'grand' ? GRAND_STEP : 0) + ((kind === 'treble' ? TREBLE.top : BASS.top) - position(n)) * 5
            drawReference(ctx, pitchName(n), lead - 14, y, n.octave === 4 && n.letter === 0)
          }

    // Accidentals last until the end of the line, as in a measure.
    const active = new Map<number, number>()
    const shown = (n: Note) => active.get(position(n)) ?? signature[music][n.letter] ?? 0
    steps.forEach((step, i) => {
      const mark = marks?.[i] ?? 'todo'
      const colour = (n: Note) => {
        if (mark === 'clean' || (mark === 'current' && present.includes(n.midi))) return colours.good
        if (mark === 'missed') return colours.soft
        return colours.ink
      }
      for (const kind of ['treble', 'bass'] as const) {
        const stave = staves[kind]
        const notes = step.notes.filter((n) => (clef === 'grand' ? n.midi >= 60 === (kind === 'treble') : true))
        if (!stave || !notes.length) continue
        const marksNeeded = notes.map((n) => {
          const need = shown(n) !== n.alter || (n.alter !== 0 && signature[music][n.letter] !== n.alter)
          active.set(position(n), n.alter)
          return need
        })
        // Beside a held note, the moving hand's note looks like the ones that follow it.
        const moving = step.hold && !step.hold.includes(notes[0])
        drawNote(ctx, stave, kind, notes, step.notes.length > 1 && !moving ? 'w' : 'q', xAt(i), marksNeeded, notes.map(colour), colours.ink)
      }
      if (mark === 'current' && wrong) {
        const kind = clef === 'grand' ? (wrong.midi >= 60 ? 'treble' : 'bass') : clef
        // Leave it off when it would fall outside the drawing or into the other staff.
        const at = position(wrong)
        const line = kind === 'treble' ? TREBLE.top : BASS.top
        const y = top + (kind === 'bass' && clef === 'grand' ? GRAND_STEP : 0) + (line - at) * 5
        if (y > 6 && y < height - 6)
          drawNote(ctx, staves[kind]!, kind, [wrong], step.notes.length > 1 ? 'w' : 'q', xAt(i) + Math.min(27, column / 2), [shown(wrong) !== wrong.alter], [colours.bad], colours.ink)
      }
      if (careful?.[i]) {
        // In the margin every layout leaves under its lowest note and stem, so it never meets one or changes the size.
        const [x, y] = [xAt(i), height - 1]
        ctx.save()
        ctx.setFillStyle(colours.ink)
        ctx.beginPath()
        ctx.moveTo(x - 4.5, y)
        ctx.lineTo(x + 4.5, y)
        ctx.lineTo(x, y - 7)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      const text = names ? step.notes.map(fullName).join(' ') : labels ? step.label : undefined
      if (text) {
        ctx.save()
        ctx.setFont('system-ui, sans-serif', names && step.notes.length > 2 ? 9 : 12, 'bold')
        ctx.setFillStyle(mark === 'missed' ? colours.soft : colours.ink)
        ctx.fillText(text, xAt(i) - ctx.measureText(text).width / 2, 13)
        ctx.restore()
      }
    })
  }, [width, fonts, clef, music, steps, marks, careful, present, wrong, names, labels, showReferences, scale, top, height])

  return <div ref={host} className="staff" role="img" aria-label={label ?? 'Music staff'} style={{ height: height * scale }} />
}

/** A letter in a small round tag, which can't be mistaken for a note to play. */
function drawReference(ctx: RenderContext, text: string, x: number, y: number, ledger: boolean) {
  const line = (half: number, width: number, colour: string) => {
    ctx.setLineWidth(width)
    ctx.setStrokeStyle(colour)
    ctx.beginPath()
    ctx.moveTo(x - half, y)
    ctx.lineTo(x + half, y)
    ctx.stroke()
  }
  ctx.save()
  if (ledger) line(12, 1, colours.line)
  ctx.setLineCap('round')
  const half = text.length > 1 ? 3 : 0.01
  line(half, 12, colours.felt)
  line(half, 10.5, colours.tint)
  // The size is in points. The offset is half the height of a capital.
  ctx.setFont('system-ui, sans-serif', 8, 'bold')
  ctx.setFillStyle(colours.ink)
  ctx.fillText(text, x - ctx.measureText(text).width / 2, y + 3.8)
  ctx.restore()
}

function drawNote(ctx: RenderContext, stave: Stave, clef: string, notes: Note[], duration: string, x: number, accidentals: boolean[], colours: string[], ink: string) {
  const sorted = notes.map((n, i) => ({ n, a: accidentals[i], c: colours[i] })).sort((p, q) => position(p.n) - position(q.n))
  const vex = new StaveNote({ keys: sorted.map((s) => vexKey(s.n)), duration, clef, autoStem: true })
  vex.setLedgerLineStyle({ strokeStyle: ink, lineWidth: 1 })
  sorted.forEach((s, i) => {
    if (s.a) vex.addModifier(new Accidental(ACC[s.n.alter]), i)
    vex.setKeyStyle(i, { fillStyle: s.c, strokeStyle: s.c })
  })
  if (sorted.length === 1) vex.setStyle({ fillStyle: sorted[0].c, strokeStyle: sorted[0].c })
  vex.setStave(stave).setContext(ctx)
  vex.addToModifierContext(new ModifierContext())
  const tick = new TickContext()
  tick.addTickable(vex).preFormat()
  tick.setX(0)
  tick.setX(x - vex.getNoteHeadBeginX() - 6)
  vex.draw()
}
