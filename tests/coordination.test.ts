import { expect, test } from 'vitest'
import { lessons, type Step } from '../src/music/lessons.ts'
import { play, render, rng } from './piano.ts'

const make = (id: string, seed: number, length = 20) =>
  lessons.find((l) => l.id === id)!.generate({ random: rng(seed), length, weight: () => 0, range: { low: 21, high: 108 } })!.steps
const seeds = Array.from({ length: 50 }, (_, i) => i + 1)
const midis = (s: Step) => s.notes.map((n) => n.midi)

test('taking turns goes left, right, left, right', () => {
  for (const seed of seeds)
    make('alternating', seed).forEach((s, i) => {
      expect(s.notes.length).toBe(1)
      expect(s.notes[0].midi < 60).toBe(i % 2 === 0)
    })
})
test('opposite directions mirrors the hands and avoids gaps that cannot be heard', () => {
  for (const seed of seeds) {
    const steps = make('contrary', seed).map(midis)
    expect(steps.at(-1)).toEqual(steps[0])
    steps.forEach(([left, right], i) => {
      expect(left < 60 && right >= 60).toBe(true)
      expect([12, 19, 24, 28, 31, 34, 36]).not.toContain(right - left)
      if (i) expect(Math.sign(right - steps[i - 1][1])).toBe(-Math.sign(left - steps[i - 1][0]))
    })
  }
})
test.each(['chord-melody', 'holding'])('%s strikes what is held once, then moves only the other hand', (id) => {
  for (const seed of seeds)
    make(id, seed).forEach((s, i, all) => {
      const hold = s.hold!.map((n) => n.midi)
      if (i % 4 === 0) expect(midis(s)).toEqual(expect.arrayContaining(hold))
      else {
        expect(s.hold).toBe(all[i - 1].hold)
        expect(s.notes.length).toBe(1)
        expect(s.notes[0].midi < 60).toBe(hold[0] >= 60)
      }
    })
})

test('a wrong note is still caught while the other hand holds', () => {
  const audio = render([{ at: 0.4, midi: 48 }, { at: 0.4, midi: 62, release: 1.3 }, { at: 1.4, midi: 65, release: 2.2 }, { at: 2.4, midi: 64 }], 3.4)
  const r = play([[48, 62], [64]], audio, undefined, () => [48])
  expect(r.step).toBe(2)
  expect(r.wrong.map((w) => w.midi)).toEqual([65])
})
