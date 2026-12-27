/** How a lesson is laid out in time when it scrolls. No browser APIs here. */
import { pickByShare } from './chance.ts'
import type { Step } from './lessons.ts'

export const RHYTHMS = { even: 'Even notes', halves: 'Longer notes', eighths: 'Eighths too' }
export type Rhythm = keyof typeof RHYTHMS

/** The fastest tempos the note detector has been tested at when notes don't wait. */
const FASTEST: Record<Rhythm, number> = { even: 120, halves: 120, eighths: 80 }
export const fastest = (rhythm: Rhythm, steps: Step[]) => FASTEST[onlyChords(steps) ? 'even' : rhythm]

/** Lessons made only of chords or pairs never get less than a half note, which leaves time to move the hand. */
export const onlyChords = (steps: Step[]) => steps.every((s) => s.notes.length > 1 && !s.hold)

export interface Timing {
  /** When each step is due, in beats from the start. */
  at: number[]
  /** How long each step lasts. A held note lasts until the next one is struck. */
  beats: number[]
  /** The whole length, in full bars. */
  total: number
  bar: number
  /** One beat in a bar is a plain pulse: it is counted in fours, but no bars are drawn. */
  drawBars: boolean
}

/** Does this step strike a note that is then held under the following ones? */
export const startsHold = ({ notes, hold }: Step) => !!hold && notes.some((n) => hold.some((h) => h.midi === n.midi))

export function timing(steps: Step[], rhythm: Rhythm, beatsPerBar: number, random: () => number): Timing {
  const bar = beatsPerBar === 1 ? 4 : beatsPerBar
  const chords = onlyChords(steps)
  const beats: number[] = []
  for (let from = 0; from < steps.length; ) {
    let to = from + 1
    while (to < steps.length && !startsHold(steps[to])) to++
    const count = to - from
    beats.push(...(steps[from].hold ? heldLine(count, rhythm, bar, random) : line(count, rhythm, bar, random, chords)))
    from = to
  }
  const at: number[] = []
  let sum = 0
  for (const b of beats) {
    at.push(sum)
    sum += b
  }
  return { at, beats, total: Math.ceil(sum / bar) * bar, bar, drawBars: beatsPerBar > 1 }
}

/** Lengths that never cross a bar line. */
function line(count: number, rhythm: Rhythm, bar: number, random: () => number, chords = false): number[] {
  const lengths: number[] = []
  let at = 0
  while (lengths.length < count) {
    const place = at % bar
    const left = bar - place
    const more = count - lengths.length
    let cells: { cell: number[]; share: number }[]
    if (chords) {
      cells = (rhythm === 'even' ? [2, 3] : [2, 3, 4]).map((n) => ({ cell: [n], share: n === 2 ? 2 : 1 }))
        // One beat left over would be too short for a chord.
        .filter(({ cell: [n] }) => n <= left && left - n !== 1 && (rhythm !== 'even' || n === 2 || left === 3))
    } else if (rhythm === 'even') cells = [{ cell: [1], share: 1 }]
    // A long last note sounds like an ending.
    else if (more === 1) cells = [{ cell: [Math.min(4, left)], share: 1 }]
    else {
      cells = [{ cell: [1], share: 4 }]
      if (left === 2 || (left > 2 && place % 2 === 0)) cells.push({ cell: [2], share: 3 })
      if (place === 0) for (const n of [3, 4]) if (n <= left) cells.push({ cell: [n], share: 0.7 })
      if (rhythm === 'eighths') cells.push({ cell: [0.5, 0.5], share: 5 })
    }
    const { cell } = pickByShare(random, cells)
    lengths.push(...cell)
    at += cell.reduce((a, b) => a + b, 0)
  }
  return lengths
}

/** Lengths for the steps under one held note. They fill whole bars, or half of a long one, so that the next is struck on a strong beat. */
function heldLine(count: number, rhythm: Rhythm, bar: number, random: () => number): number[] {
  const fours = bar % 4 === 0 || bar === 2
  const room = fours ? (rhythm === 'halves' ? count * 2 : count) : Math.ceil(count / bar) * bar
  if (rhythm !== 'even')
    for (let tries = 0; tries < 500; tries++) {
      const lengths = line(count, rhythm, bar, random)
      // The held notes need time to be heard before the next note.
      if (lengths[0] >= 1 && lengths.reduce((a, b) => a + b, 0) === room) return lengths
    }
  return room === count * 2 ? Array(count).fill(2) : [...Array(count - 1).fill(1), room - count + 1]
}

/**
 * Beats from this step to the next as a lesson that waits writes them: single notes as quarters, and chords and pairs as whole notes. A chord
 * held under a melody is a whole note too, but the melody goes on after one beat.
 */
export const beatsWritten = ({ notes, hold }: Step) => (notes.length > 1 && !hold ? 4 : 1)

/** Whole bars, and never so few beats that there is no time to get ready. */
export const countInFor = (beatsPerBar: number) => Math.ceil(3 / beatsPerBar) * beatsPerBar

/** Where a beat falls in its bar, from 0. Beats before the music starts are negative. */
export const placeInBar = (beat: number, beatsPerBar: number) => ((beat % beatsPerBar) + beatsPerBar) % beatsPerBar

/** The step nearest to a beat. */
export function stepAt(at: number[], beat: number): number {
  let i = 0
  while (i + 1 < at.length && beat >= (at[i] + at[i + 1]) / 2) i++
  return i
}
