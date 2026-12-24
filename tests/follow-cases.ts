import { Follower } from '../src/audio/follow.ts'
import { lessons, type Step } from '../src/music/lessons.ts'
import { beatsPerStep } from '../src/music/pace.ts'
import { render, RATE, rng, type Strike } from './piano.ts'

export function exercise(id: string, length = 10, seed = 4): Step[] {
  return lessons.find((l) => l.id === id)!.generate({ random: rng(seed), length, weight: () => 0, range: { low: 21, high: 108 } })!.steps
}
interface Playing {
  /** Seconds from the beat to the strike. */
  offset?: (i: number) => number
  /** What is really played. Null for nothing. */
  played?: (midi: number, i: number) => number | null
  pedal?: boolean
}
const START = 0.7
/** Play a lesson in time and give the steps that were heard and missed, as the scrolling screen does it. */
export function follow(steps: Step[], bpm: number, { offset = () => 0, played = (m) => m, pedal }: Playing = {}) {
  const gap = (60 / bpm) * beatsPerStep(steps)
  const strikes = steps.flatMap((s, i) => s.notes.flatMap(({ midi }): Strike[] => {
    const real = played(midi, i)
    const at = START + i * gap + offset(i)
    const length = s.hold?.some((h) => h.midi === midi) ? 4 : 1
    return real === null ? [] : [{ at, midi: real, release: pedal ? undefined : at + length * gap * 0.95 }]
  }))
  const audio = render(strikes, START + steps.length * gap + 0.8, { seed: 3 })
  const follower = new Follower(RATE)
  const { size } = follower
  const padded = new Float32Array(audio.length + size)
  padded.set(audio, size)
  const due = (i: number) => ({ notes: steps[i].notes.map((n) => n.midi), hold: steps[i].hold?.map((n) => n.midi), at: START + i * gap })
  const heard: number[] = []
  const missed: number[] = []
  for (let end = size; end <= padded.length; end += Math.round(RATE * 0.035)) {
    const r = follower.process(padded.subarray(end - size, end), (end - size) / RATE, steps.length, due, gap)
    heard.push(...r.heard)
    missed.push(...r.missed)
  }
  return { heard, missed }
}
export const all = (steps: Step[]) => steps.map((_, i) => i)
