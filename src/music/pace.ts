/** How a lesson is laid out in time when it scrolls. No browser APIs here. */
import type { Step } from './lessons.ts'

/** The fastest tempo the note detector has been tested at when notes don't wait. */
export const FASTEST = 120

/**
 * Beats from each step to the next. Real rhythms don't exist yet, so all steps last the same: single notes are quarter notes,
 * and lessons made only of chords or pairs get half notes, which leave time to move the hand.
 */
export const beatsPerStep = (steps: Step[]) => (steps.every((s) => s.notes.length > 1 && !s.hold) ? 2 : 1)

/** Whole bars, and never so few beats that there is no time to get ready. */
export const countInFor = (beatsPerBar: number) => Math.ceil(3 / beatsPerBar) * beatsPerBar

/** Where a beat falls in its bar, from 0. Beats before the music starts are negative. */
export const placeInBar = (beat: number, beatsPerBar: number) => ((beat % beatsPerBar) + beatsPerBar) % beatsPerBar
