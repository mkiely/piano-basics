import { LOOK_MS } from '../src/audio/detector.ts'
import { Follower } from '../src/audio/follow.ts'
import { alsoSounding, checked, type Step } from '../src/music/lessons.ts'
import { timing, type Rhythm } from '../src/music/pace.ts'
import { make } from './made.ts'
import { render, RATE, rng, type Strike } from './piano.ts'

export function exercise(id: string, length = 10, seed = 4): Step[] {
  return make(id, seed, { length }).steps
}
interface Playing {
  /** Seconds from the beat to the strike. */
  offset?: (i: number) => number
  /** What is really played. Null for nothing. */
  played?: (midi: number, i: number) => number | null
  pedal?: boolean
  rhythm?: Rhythm
  seed?: number
}
const START = 0.7
/** Play a lesson in time and give the steps that were heard and missed, as the scrolling screen does it. */
export function follow(steps: Step[], bpm: number, { offset = () => 0, played = (m) => m, pedal, rhythm = 'even', seed = 6 }: Playing = {}) {
  const time = timing(steps, rhythm, 4, rng(seed))
  const beat = 60 / bpm
  const dueAt = (i: number) => START + time.at[i] * beat
  const strikes = steps.flatMap((s, i) => s.notes.flatMap(({ midi }): Strike[] => {
    const real = played(midi, i)
    const at = dueAt(i) + offset(i)
    const last = s.hold?.some((h) => h.midi === midi) ? i + 3 : i
    return real === null ? [] : [{ at, midi: real, release: pedal ? undefined : at + (dueAt(last) + time.beats[last] * beat - dueAt(i)) * 0.95 }]
  }))
  const audio = render(strikes, START + time.total * beat + 0.8, { seed: 3 })
  const follower = new Follower(RATE)
  const { size } = follower
  const padded = new Float32Array(audio.length + size)
  padded.set(audio, size)
  const due = (i: number) => ({ notes: checked(steps[i]).map((n) => n.midi), hold: alsoSounding(steps[i]).map((n) => n.midi), at: dueAt(i) })
  const heard: number[] = []
  const missed: number[] = []
  for (let end = size; end <= padded.length; end += Math.round(RATE * LOOK_MS / 1000)) {
    const r = follower.process(padded.subarray(end - size, end), (end - size) / RATE, steps.length, due)
    heard.push(...r.heard)
    missed.push(...r.missed)
  }
  return { heard, missed }
}
export const all = (steps: Step[]) => steps.map((_, i) => i)
