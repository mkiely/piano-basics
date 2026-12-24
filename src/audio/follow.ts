import { Detector, type DetectorOptions } from './detector.ts'

/** How long before a step is due its listener starts, in seconds. It first learns what is still ringing. */
export const LEAD = 0.4
/** How far from the beat a note may be struck and still count. Generous: this doesn't judge timing. */
export const LATE = 0.25
/** The detector needs this long after a strike to be sure. */
export const CONFIRM = 0.4

/** What to listen for, and when it is due, in seconds on the clock given to `process`. */
export interface Due { notes: number[]; hold?: number[]; at: number }

interface Listener { index: number; detector: Detector }

/**
 * Listens for steps that go by at a steady pace, whether or not they are played.
 *
 * A single detector can't do this: it ignores sound for a moment after each change of target, and is sure of a note only
 * some time after it was struck, when the next one may already be due. So each step has a listener of its own, and
 * their times overlap.
 */
export class Follower {
  private active: Listener[] = []
  private readonly spare: Detector[] = []
  private next = 0
  private readonly create: () => Detector

  constructor(sampleRate: number, options?: DetectorOptions) {
    this.create = () => new Detector(sampleRate, options)
  }

  /** Forget what is being listened for, and carry on from step `next`. */
  reset(next: number) {
    for (const { detector } of this.active) this.spare.push(detector)
    this.active = []
    this.next = next
  }

  /** Samples needed. */
  get size() {
    if (!this.spare.length && !this.active.length) this.spare.push(this.create())
    return (this.spare[0] ?? this.active[0].detector).size
  }

  /** `gap` is the time between steps in seconds. Gives the steps heard, and the ones whose time has run out. */
  process(samples: Float32Array, now: number, steps: number, due: (index: number) => Due, gap: number): { heard: number[]; missed: number[] } {
    const lead = Math.min(LEAD, gap * 0.5)
    const heard: number[] = []
    const missed: number[] = []
    while (this.next < steps && due(this.next).at - lead <= now) {
      const index = this.next++
      const detector = this.spare.pop() ?? this.create()
      const { notes, hold } = due(index)
      detector.setTarget(notes, index ? due(index - 1).notes : [], hold)
      this.active.push({ index, detector })
    }
    this.active = this.active.filter(({ index, detector }) => {
      const { correct } = detector.process(samples, now * 1000)
      const over = now > due(index).at + Math.min(LATE, gap * 0.5) + CONFIRM
      if (correct) heard.push(index)
      else if (over) missed.push(index)
      else return true
      this.spare.push(detector)
      return false
    })
    return { heard, missed }
  }
}
