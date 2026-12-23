import { describe, expect, test } from 'vitest'
import { lessons } from '../src/music/lessons.ts'
import { pianoRange, SIZES } from '../src/piano.ts'
import { play, render, rng } from './piano.ts'

const full = { low: 21, high: 108 }
const sizes = Object.entries(SIZES).map(([keys, lowest]) => pianoRange({ keys: Number(keys), lowest }))

describe.each(lessons.map((l) => [l.id, l] as const))('%s', (_, lesson) => {
  test('generates varied, playable steps', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { steps } = lesson.generate({ random: rng(seed), length: 20, weight: () => 0, range: full })!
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
    const steps = lesson.generate({ random: rng(3), length: 14, weight: () => 0, range: full })!.steps.map((s) => s.notes.map((n) => n.midi))
    const strikes = steps.flatMap((s, i) => s.map((midi) => ({ at: 0.4 + i * 0.9, midi, release: 1.05 + i * 0.9 })))
    const r = play(steps, render(strikes, 0.8 + steps.length * 0.9, { seed: 11 }))
    expect(r).toMatchObject({ step: steps.length, wrong: [] })
  })
})

const missing = (range: { low: number; high: number }) =>
  lessons.filter((l) => !l.generate({ random: rng(1), length: 20, weight: () => 0, range })).map((l) => l.id)

describe('keyboard sizes', () => {
  test('every lesson stays on the keys the player has, wherever a small keyboard starts', () => {
    const ranges = [...sizes, ...[25, 37].flatMap((keys) => [36, 41, 53, 60, 72].map((lowest) => pianoRange({ keys, lowest })))]
    for (const range of ranges)
      for (const lesson of lessons)
        for (let seed = 1; seed <= 10; seed++) {
          const exercise = lesson.generate({ random: rng(seed), length: 20, weight: () => 0, range })
          if (!exercise) continue
          const where = `${lesson.id} on ${range.low}-${range.high}`
          expect(exercise.steps.length, where).toBeGreaterThanOrEqual(12)
          exercise.steps.forEach((s, i) => {
            const midis = s.notes.map((n) => n.midi)
            expect(Math.min(...midis), where).toBeGreaterThanOrEqual(range.low)
            expect(Math.max(...midis), where).toBeLessThanOrEqual(range.high)
            if (i) expect(midis, where).not.toEqual(exercise.steps[i - 1].notes.map((n) => n.midi))
          })
        }
  })
  test('37 keys and up can play every lesson', () => {
    for (const range of sizes.filter((r) => r.high - r.low >= 36)) expect(missing(range)).toEqual([])
  })
  test('25 keys leave out only what does not fit', () => {
    expect(missing(pianoRange({ keys: 25, lowest: 48 }))).toEqual(['ledger', 'sevenths', 'g-major', 'f-major', 'd-major', 'a-minor'])
  })
})
