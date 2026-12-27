/** Where things go on the staves, in staff units. No browser APIs here. */
import type { Clef, Step } from '../music/lessons.ts'
import { chordInWords, position, type Note, type StaffName } from '../music/theory.ts'

export interface StaffLayout { top: number; height: number }

// Staff positions (see `position`) of the outer lines.
export const OUTER = { treble: { top: 38, bottom: 30 }, bass: { top: 26, bottom: 18 } }
/** The positions of the short lines that a note outside the staff needs. */
export function ledgerLines(staff: StaffName, at: number): number[] {
  const { top, bottom } = OUTER[staff]
  const lines: number[] = []
  for (let l = top + 2; l <= at; l += 2) lines.push(l)
  for (let l = bottom - 2; l >= at; l -= 2) lines.push(l)
  return lines
}
const STAFF_HEIGHT = 40
/** Room above the staff for a treble clef with the key's name over it. */
const KEY_ROOM = 28
/** From the top line of the treble staff to the top line of the bass staff. */
export const GRAND_STEP = 98

/** From the first line of text above the notes to the second. */
export const SECOND_LINE = 12
/** What is written in words above the staff. */
export interface Words {
  /** Some chords need a second line of text. */
  second?: boolean
  /** The key is named above the clef. */
  key?: boolean
}
/** Whether any chord needs a second line when it is written in words. */
export const needsSecondLine = (steps: Step[]) => steps.some((s) => s.label && (chordInWords(s.label)?.length ?? 0) > 1)

/** Smallest height that fits every note in the exercise, and every label, in staff units. */
export function staffLayout(clef: Clef, steps: Step[], text: boolean, labels: Note[] = [], words: Words = {}): StaffLayout {
  const all = steps.flatMap((s) => s.notes.map(position))
  const upper = OUTER[clef === 'bass' ? 'bass' : 'treble']
  const lower = OUTER[clef === 'treble' ? 'treble' : 'bass']
  const tags = labels.map(position)
  // Labels stand to the left of the text, so they can share its height.
  const top = Math.max(Math.max(words.key ? KEY_ROOM : 22, (Math.max(...all) - upper.top) * 5 + 12) + (text ? 18 : 0) + (text && words.second ? SECOND_LINE : 0), (Math.max(...tags) - upper.top) * 5 + 8)
  const bottom = Math.max(24, (lower.bottom - Math.min(...all)) * 5 + 12, (lower.bottom - Math.min(...tags)) * 5 + 8)
  return { top, height: top + (clef === 'grand' ? GRAND_STEP : 0) + STAFF_HEIGHT + bottom }
}

/** How the bars of a piece meet the ends of one line of it, from the step `start` up to but not including `end`. Nothing for lessons, which have no bars. */
export function barsAround(steps: Step[], start: number, end: number): { earlier?: Step[]; endsBar?: boolean } {
  const starts = (s: Step) => s.bar !== undefined
  if (!steps.some(starts)) return {}
  const from = steps.slice(0, start + 1).findLastIndex(starts)
  return { earlier: steps.slice(Math.max(from, 0), start), endsBar: end >= steps.length || starts(steps[end]) }
}
