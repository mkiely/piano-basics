import { describe, expect, test } from 'vitest'
import { lessons } from '../src/music/lessons.ts'
import { play, render, rng } from './piano.ts'

describe.each(lessons.map((l) => [l.id, l] as const))('%s', (_, lesson) => {
  test('generates varied, playable steps', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { steps } = lesson.generate({ random: rng(seed), length: 20, weight: () => 0 })
      expect(steps.length).toBeGreaterThanOrEqual(12)
      steps.forEach((s, i) => {
        const midis = s.notes.map((n) => n.midi)
        expect(Math.min(...midis)).toBeGreaterThanOrEqual(36)
        expect(Math.max(...midis)).toBeLessThanOrEqual(84)
        if (i) expect(midis).not.toEqual(steps[i - 1].notes.map((n) => n.midi))
      })
    }
  })
  test('can be played from start to finish by ear', () => {
    const steps = lesson.generate({ random: rng(3), length: 14, weight: () => 0 }).steps.map((s) => s.notes.map((n) => n.midi))
    const strikes = steps.flatMap((s, i) => s.map((midi) => ({ at: 0.4 + i * 0.9, midi, release: 1.05 + i * 0.9 })))
    const r = play(steps, render(strikes, 0.8 + steps.length * 0.9, { seed: 11 }))
    expect(r).toMatchObject({ step: steps.length, wrong: [] })
  })
})
