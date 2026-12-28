import { useLayoutEffect } from 'react'
import { Accidental, BarlineType, Dot, ModifierContext, Renderer, Stave, StaveConnector, StaveNote, TickContext, type RenderContext } from 'vexflow/bravura'
import type { Clef, Step } from '../music/lessons.ts'
import { references as labelsFor, type References } from '../music/references.ts'
import { keyTitle, signature, type KeyName } from '../music/signatures.ts'
import { chordInWords, fullName, pitchName, position, vexKey, type Note, type StaffName } from '../music/theory.ts'
import { GRAND_STEP, ledgerLines, OUTER, SECOND_LINE, type StaffLayout } from './staff-layout.ts'
import { useMusicFonts } from './useMusicFonts.ts'
import { useSize } from './useSize.ts'

export type Mark = 'todo' | 'current' | 'clean' | 'missed'
interface Props {
  clef: Clef
  music: KeyName
  steps: Step[]
  marks?: Mark[]
  /** Steps to put a small "take care" mark under. */
  careful?: boolean[]
  /** Steps whose notes and names to leave out. They still take their space, and their accidentals still last. */
  hidden?: boolean[]
  /** Only in music with bars: the steps of the first bar that were on the line before. Their accidentals still count. */
  earlier?: Step[]
  /** Only in music with bars: whether one ends where the line does. */
  endsBar?: boolean
  /** Notes of the current step already heard. */
  present?: number[]
  wrong?: Note | null
  names?: boolean
  labels?: boolean
  /** Write the labels of chords in words. */
  spellOut?: boolean
  /** Name the key above the clef. The layout needs room for it. */
  nameKey?: boolean
  /** Label these lines and spaces after the clef. Takes `REFERENCE_WIDTH` more before the first note. */
  references?: References
  /** Draw each note as a tag with its letter, like the reference notes. */
  tags?: boolean
  scale?: number
  layout: StaffLayout
  /** A time signature such as 3/4. Takes `TIME_WIDTH` more before the first note. */
  time?: string
  /** Width in pixels. Measured from the page when left out. */
  width?: number
  label?: string
}

export const ACC: Record<number, string> = { [-2]: 'bb', [-1]: 'b', 0: 'n', 1: '#', 2: '##' }

// Drawn as CSS variables, so the music follows the theme without being redrawn.
const colours = { ink: 'var(--ink)', line: 'var(--staff-line)', good: 'var(--good)', bad: 'var(--bad)', tint: 'var(--tint)', felt: 'var(--felt)', soft: 'var(--soft)' }

/** Space taken by the clef and key signature before the first note, in staff units. */
export const leadIn = (music: KeyName) => 62 + Object.keys(signature[music]).length * 11

export const REFERENCE_WIDTH = 20
export const TIME_WIDTH = 24

export function Staff({ clef, music, steps, marks, careful, hidden: hiding, earlier, endsBar, present = [], wrong, names, labels, spellOut, nameKey, references, tags, scale = 1, layout, time, width: given, label }: Props) {
  const [host, measured] = useSize(given !== undefined)
  const width = given ?? measured.width
  const fonts = useMusicFonts()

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
    const staves: Partial<Record<StaffName, Stave>> = {}
    const addStave = (kind: StaffName, y: number) => {
      const s = new Stave(inset, y, w - inset - 2)
      s.addClef(kind)
      if (Object.keys(signature[music]).length) s.addKeySignature(music)
      if (time) s.addTimeSignature(time)
      if (endsBar === false) s.setEndBarType(BarlineType.NONE)
      s.setStyle({ strokeStyle: colours.line, fillStyle: colours.ink })
      s.setContext(ctx)
      staves[kind] = s
    }
    // VexFlow leaves 40 units above the top line.
    if (clef !== 'bass') addStave('treble', top - 40)
    if (clef !== 'treble') addStave('bass', top - 40 + (clef === 'grand' ? GRAND_STEP : 0))

    const lead = leadIn(music) + inset + (time ? TIME_WIDTH : 0) + (references ? REFERENCE_WIDTH : 0)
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
      for (const type of ['brace', 'singleLeft', ...(endsBar ? ['singleRight' as const] : [])] as const)
        new StaveConnector(staves.treble, staves.bass).setType(type).setContext(ctx).draw()

    if (nameKey) leftText(ctx, `Key: ${keyTitle(music)}`, inset, top - 18, 9, lead - inset - 4 - (references ? REFERENCE_WIDTH : 0))

    const drawTag = (kind: StaffName, n: Note, x: number) => {
      const y = top + (kind === 'bass' && clef === 'grand' ? GRAND_STEP : 0) + (OUTER[kind].top - position(n)) * 5
      drawReference(ctx, pitchName(n), x, y, ledgerLines(kind, position(n)).map((l) => y + (position(n) - l) * 5))
    }
    if (references)
      for (const kind of ['treble', 'bass'] as const)
        if (staves[kind]) for (const n of labelsFor(kind, clef, music, references)) drawTag(kind, n, lead - 14)

    // One size for every chord's name, small enough for each to stay in its column where chords are side by side.
    const chordWords = spellOut && !names ? steps.map((s) => (s.label && chordInWords(s.label)) || []) : []
    const crowded = chordWords.some((words, i) => words.length && chordWords[i + 1]?.length)
    const wordSize = crowded ? sizeWithin(ctx, chordWords.flat(), WORDS, column - 6) : WORDS

    // Accidentals last until the bar line, or in lessons, which have no bars, until the end of the line.
    const active = new Map(earlier?.flatMap((s) => s.notes.map((n) => [position(n), n.alter] as const)))
    const shown = (n: Note) => active.get(position(n)) ?? signature[music][n.letter] ?? 0
    /** Where the notes of the step before end. */
    let before = 0
    steps.forEach((step, i) => {
      if (step.bar !== undefined) active.clear()
      let [from, to] = [xAt(i), xAt(i)]
      const mark = marks?.[i] ?? 'todo'
      const hidden = hiding?.[i]
      const colour = (n: Note) => {
        if (mark === 'clean' || (mark === 'current' && present.includes(n.midi))) return colours.good
        if (mark === 'missed') return colours.soft
        return colours.ink
      }
      for (const kind of ['treble', 'bass'] as const) {
        const stave = staves[kind]
        const notes = step.notes.filter((n, at) => clef !== 'grand' || (step.staves ? step.staves[at] === kind : n.midi >= 60 === (kind === 'treble')))
        if (!stave || !notes.length) continue
        if (tags) {
          for (const n of notes) drawTag(kind, n, xAt(i))
          continue
        }
        const marksNeeded = notes.map((n) => {
          const need = shown(n) !== n.alter || (n.alter !== 0 && signature[music][n.letter] !== n.alter)
          active.set(position(n), n.alter)
          return need
        })
        // Beside a held note, the moving hand's note looks like the ones that follow it.
        const moving = step.hold && !step.hold.includes(notes[0])
        const vex = placeNote(ctx, stave, kind, notes, step.notes.length > 1 && !moving ? 'w' : 'q', xAt(i), marksNeeded, notes.map(colour), colours.ink)
        const { modLeftPx, leftDisplacedHeadPx, notePx, rightDisplacedHeadPx } = vex.getMetrics()
        const head = vex.getNoteHeadBeginX()
        from = Math.min(from, head - modLeftPx - leftDisplacedHeadPx)
        to = Math.max(to, head + notePx + rightDisplacedHeadPx)
        if (!hidden) vex.draw()
      }
      // In the middle of the gap, which accidentals make narrower.
      if (step.bar !== undefined && i > 0) {
        ctx.save()
        ctx.setFillStyle(colours.ink)
        ctx.fillRect((before + from) / 2 - 0.5, top, 1, clef === 'grand' ? GRAND_STEP + 40 : 40)
        ctx.restore()
      }
      before = to
      if (mark === 'current' && wrong) {
        const kind = clef === 'grand' ? (wrong.midi >= 60 ? 'treble' : 'bass') : clef
        // Leave it off when it would fall outside the drawing or into the other staff.
        const at = position(wrong)
        const line = OUTER[kind].top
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
      const colourOfText = mark === 'missed' ? colours.soft : colours.ink
      const text = hidden ? undefined : names ? step.notes.map(fullName).join(' ') : labels ? step.label ?? (step.bar === undefined ? undefined : `bar ${step.bar}`) : undefined
      const words = spellOut && !names && text ? chordInWords(text) : undefined
      if (words) chordText(ctx, words, xAt(i), wordSize, colourOfText)
      else if (text) centredText(ctx, text, xAt(i), 13, names && step.notes.length > 2 ? 9 : 12, colourOfText)
    })
  }, [width, fonts, clef, music, steps, marks, careful, hiding, earlier, endsBar, present, wrong, names, labels, spellOut, nameKey, references, tags, scale, top, height, time])

  return <div ref={host} className="staff" role="img" aria-label={label ?? 'Music staff'} style={{ height: height * scale }} />
}

/** Bold text with its middle at `x`. The size is in points. */
export function centredText(ctx: RenderContext, text: string, x: number, y: number, size: number, colour: string) {
  ctx.save()
  ctx.setFont('system-ui, sans-serif', size, 'bold')
  ctx.setFillStyle(colour)
  ctx.fillText(text, x - ctx.measureText(text).width / 2, y)
  ctx.restore()
}

/** The largest size of a chord's name in words. */
export const WORDS = 10
/** The largest size, up to `size`, at which none of the texts is wider than `most`. */
export function sizeWithin(ctx: RenderContext, texts: string[], size: number, most: number) {
  ctx.save()
  ctx.setFont('system-ui, sans-serif', size, 'bold')
  const width = Math.max(...texts.map((text) => ctx.measureText(text).width))
  ctx.restore()
  return width > most ? (size * most) / width : size
}

/** A chord in words, with its lowest note on a second line if that isn't the root. */
export function chordText(ctx: RenderContext, words: string[], x: number, size: number, colour: string) {
  words.forEach((line, i) => centredText(ctx, line, x, 13 + i * SECOND_LINE, size, colour))
}

function leftText(ctx: RenderContext, text: string, x: number, y: number, size: number, most: number) {
  ctx.save()
  ctx.setFont('system-ui, sans-serif', sizeWithin(ctx, [text], size, most), 'bold')
  ctx.setFillStyle(colours.ink)
  ctx.fillText(text, x, y)
  ctx.restore()
}

/** The height of a tag. Staff lines are 10 apart and 1 thick, so a tag in a space must stay under 9 to leave both lines clear. */
const TAG = 8.5

/** A letter in a small round tag, which can't be mistaken for a note to play. */
function drawReference(ctx: RenderContext, text: string, x: number, y: number, ledgers: number[]) {
  const line = (half: number, width: number, colour: string, at = y) => {
    ctx.setLineWidth(width)
    ctx.setStrokeStyle(colour)
    ctx.beginPath()
    ctx.moveTo(x - half, at)
    ctx.lineTo(x + half, at)
    ctx.stroke()
  }
  ctx.save()
  const half = text.length > 1 ? 3 : 0.75
  for (const at of ledgers) line(half + 6, 1, colours.line, at)
  ctx.setLineCap('round')
  line(half, TAG, colours.felt)
  line(half, TAG - 1, colours.tint)
  ctx.restore()
  // Lower by half the height of a capital.
  centredText(ctx, text, x, y + 2.9, 6.25, colours.ink)
}

export function drawNote(...args: Parameters<typeof placeNote>) {
  placeNote(...args).draw()
}

/** A note ready to draw, with the middle of a quarter note's head at `x`. */
export function placeNote(ctx: RenderContext, stave: Stave, clef: string, notes: Note[], duration: string, x: number, accidentals: boolean[], colours: string[], ink: string) {
  const sorted = notes.map((n, i) => ({ n, a: accidentals[i], c: colours[i] })).sort((p, q) => position(p.n) - position(q.n))
  const vex = new StaveNote({ keys: sorted.map((s) => vexKey(s.n)), duration, clef, autoStem: true })
  if (duration.includes('d')) Dot.buildAndAttach([vex], { all: true })
  vex.setLedgerLineStyle({ strokeStyle: ink, lineWidth: 1 })
  sorted.forEach((s, i) => {
    if (s.a) vex.addModifier(new Accidental(ACC[s.n.alter]), i)
    vex.setKeyStyle(i, { fillStyle: s.c, strokeStyle: s.c })
  })
  // Key styles leave out the stem.
  const stem = colours.every((c) => c === colours[0]) ? colours[0] : ink
  vex.setStemStyle({ fillStyle: stem, strokeStyle: stem })
  if (sorted.length === 1) vex.setStyle({ fillStyle: sorted[0].c, strokeStyle: sorted[0].c })
  vex.setStave(stave).setContext(ctx)
  vex.addToModifierContext(new ModifierContext())
  const tick = new TickContext()
  tick.addTickable(vex).preFormat()
  tick.setX(0)
  tick.setX(x - vex.getNoteHeadBeginX() - 6)
  return vex
}
