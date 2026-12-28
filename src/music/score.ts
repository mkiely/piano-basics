/** Which notes, rests and ties to write for a lesson that scrolls, so that every bar adds up. No browser APIs here. */
import type { Clef, Step } from './lessons.ts'
import { startsHold, type Timing } from './pace.ts'
import type { Length } from './rhythm.ts'
import type { Note, StaffName } from './theory.ts'

export interface Written {
  staff: StaffName
  /** In beats from the start. */
  at: number
  beats: number
  /** Empty for a rest. */
  notes: Note[]
  /** The step it belongs to. A rest has none. */
  step?: number
  /** Continues the note before it, instead of being struck. */
  tied?: true
  /** A rest for the whole bar, written in its middle. */
  empty?: true
}

const LENGTHS: Record<number, Length> = { 0.5: '8', 1: 'q', 2: 'h', 3: 'hd', 4: 'w', 6: 'wd' }
export function lengthFor(beats: number): Length {
  const length = LENGTHS[beats]
  if (!length) throw new Error(`No single note lasts ${beats} beats`)
  return length
}

export function score(clef: Clef, steps: Step[], time: Timing): Written[] {
  const staves: StaffName[] = clef === 'grand' ? ['treble', 'bass'] : [clef]
  return staves.flatMap((staff) => {
    const on = ({ staves }: Step) => (n: Note, i: number) => clef !== 'grand' || (staves ? staves[i] === staff : n.midi >= 60 === (staff === 'treble'))
    const written: Written[] = []
    /** How far this staff is filled. */
    let filled = 0
    const restUntil = (end: number) => {
      while (filled < end) {
        const until = Math.min(end, (Math.floor(filled / time.bar) + 1) * time.bar)
        written.push(...rests(staff, filled, until, time.bar))
        filled = until
      }
    }
    steps.forEach((step, i) => {
      const notes = step.notes.filter(on(step))
      if (!notes.length) return
      restUntil(time.at[i])
      const isHeld = startsHold(step) && notes.some((n) => step.hold!.some((h) => h.midi === n.midi))
      let end = time.at[i] + time.beats[i]
      if (isHeld) {
        const next = steps.findIndex((s, j) => j > i && startsHold(s))
        const last = (next < 0 ? steps.length : next) - 1
        end = time.at[last] + time.beats[last]
      }
      for (const [k, piece] of pieces(time.at[i], end, time.bar).entries())
        written.push({ staff, ...piece, notes, step: i, ...(k > 0 && { tied: true }) })
      filled = end
    })
    restUntil(time.total)
    return written
  })
}

/** A length as notes that can be written, split at bar lines. */
function pieces(from: number, to: number, bar: number): { at: number; beats: number }[] {
  const out: { at: number; beats: number }[] = []
  while (from < to) {
    const left = Math.min(to, (Math.floor(from / bar) + 1) * bar) - from
    const beats = [6, 4, 3, 2, 1, 0.5].find((b) => b <= left)!
    out.push({ at: from, beats })
    from += beats
  }
  return out
}

/** Rests within one bar. Each starts on a multiple of its own length, so the beats stay easy to see. */
function rests(staff: StaffName, from: number, to: number, bar: number): Written[] {
  if (to - from === bar) return [{ staff, at: from, beats: bar, notes: [], empty: true }]
  const out: Written[] = []
  while (from < to) {
    const beats = [4, 2, 1, 0.5].find((b) => b <= to - from && (from % bar) % b === 0 && !(b === 2 && bar === 3))!
    out.push({ staff, at: from, beats, notes: [] })
    from += beats
  }
  return out
}
