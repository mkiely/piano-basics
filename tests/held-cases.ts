import { expect } from 'vitest'
import { lessons } from '../src/music/lessons.ts'
import { play, render, rng, type Strike } from './piano.ts'

/** Play a lesson with its held notes really held down, `gap` seconds a step. Kept in several test files, which run in parallel. */
export function followsHeld(id: string, gap: number) {
  for (const seed of [1, 2, 3, 4, 5]) {
    const { steps } = lessons.find((l) => l.id === id)!.generate({ random: rng(seed), length: 12, weight: () => 0, range: { low: 21, high: 108 } })!
    const at = (i: number) => 0.4 + i * gap
    const strikes = steps.flatMap((s, i): Strike[] => s.notes.map((n) => ({
      at: at(i), midi: n.midi,
      release: s.hold?.includes(n) ? at(i - (i % 4) + 4) - 0.1 : at(i) + gap * 0.95,
    })))
    const r = play(steps.map((s) => s.notes.map((n) => n.midi)), render(strikes, at(steps.length), { seed }), undefined,
      (i) => steps[i].hold!.map((n) => n.midi))
    expect(r, `seed ${seed}`).toMatchObject({ step: steps.length, wrong: [] })
  }
}
