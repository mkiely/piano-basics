import { expect, test } from 'vitest'
import { lessons, type Context, type Step } from '../src/music/lessons.ts'
import { SIGHT_KEYS, signature, tonicLetter } from '../src/music/signatures.ts'
import { position } from '../src/music/theory.ts'
import { followed } from './heard-cases.ts'
import { rng } from './piano.ts'

const make = (id: string, seed: number, change: Partial<Context>) =>
  lessons.find((l) => l.id === id)!.generate({ random: rng(seed), length: 20, weight: () => 0, range: { low: 21, high: 108 }, ...change })!
const midis = (s: Step) => s.notes.map((n) => n.midi)
const seeds = Array.from({ length: 40 }, (_, i) => i + 1)

test.each(SIGHT_KEYS)('sight reading for two hands in %s is readable', (key) => {
  const home = [tonicLetter(key), (tonicLetter(key) + 4) % 7]
  for (const id of ['sight-grand', 'sight-together']) for (const seed of seeds) for (const length of [8, 10, 40]) {
    const { key: got, steps } = make(id, seed, { key, length })
    const name = `${id} ${seed} ${length}`
    expect([got, steps.length], name).toEqual([key, length])
    for (const s of steps) for (const n of s.notes) expect(n.alter + 0).toBe(signature[key][n.letter] ?? 0)
    // With both hands, the left may also begin and end on the third of the key.
    for (const n of [...steps[0].notes, ...steps.at(-1)!.notes]) expect(id === 'sight-together' && n.midi < 60 ? [...home, (home[0] + 2) % 7] : home, name).toContain(n.letter)
    if (Object.keys(signature[key]).length)
      for (let i = 0; i < length; i += 10) expect(steps.slice(i, i + 10).some((s) => s.notes.some((n) => n.alter)), name).toBe(true)
    if (id === 'sight-together')
      for (const s of steps) {
        const [low, high] = midis(s)
        expect(low < 60 && high >= 60, name).toBe(true)
        expect([12, 19, 24, 28, 31, 34, 36], name).not.toContain(high - low)
      }
    else steps.forEach((s, i) => expect(s.notes[0].midi < 60, name).toBe(steps[i - (i % 4)].notes[0].midi < 60))
    // Each hand stays on five notes and moves by steps and skips.
    for (const left of [true, false]) {
      const line = steps.flatMap((s) => s.notes.filter((n) => n.midi < 60 === left)).map(position)
      expect(Math.max(...line) - Math.min(...line), name).toBeLessThanOrEqual(4)
      const moves = line.slice(1).map((p, i) => Math.abs(p - line[i]))
      if (id === 'sight-grand' || !left) expect(Math.max(0, ...moves), name).toBeLessThanOrEqual(2)
      else expect(moves.filter((m) => m > 2).length / moves.length, name).toBeLessThan(0.25)
    }
  }
})
test.each(['sight-grand', 'sight-together'])('%s can be heard in every key', (id) => {
  followed(SIGHT_KEYS.flatMap((key) => make(id, 5, { key, length: 8 }).steps.map(midis)))
})
