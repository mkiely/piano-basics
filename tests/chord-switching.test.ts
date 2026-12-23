import { expect, test } from 'vitest'
import { lessons } from '../src/music/lessons.ts'
import { pitchName } from '../src/music/theory.ts'
import { play, render, rng } from './piano.ts'

const lesson = lessons.find((l) => l.id === 'chord-switching')!
const make = (length = 20, low = 21, high = 108, seed = 1) =>
  lesson.generate({ random: rng(seed), length, weight: () => 0, range: { low, high } })
const root = (label?: string) => label!.split('/')[0]
const shapes = (low: number, high: number) =>
  Object.fromEntries(make(40, low, high)!.steps.map((s) => [root(s.label), s.notes.map((n) => n.midi)]))
const LOOP = ['C', 'G', 'Am', 'F']

test('uses the closest shapes, starting from C in root position', () => {
  expect(shapes(21, 108)).toEqual({ C: [60, 64, 67], G: [59, 62, 67], Am: [60, 64, 69], F: [60, 65, 69] })
  expect(make()!.steps.flatMap((s) => s.notes).every((n) => n.alter === 0 && !/[♯♭]/.test(pitchName(n)))).toBe(true)
})
test('small keyboards without B3 get other shapes that are just as close', () => {
  expect(shapes(60, 84)).toEqual({ C: [64, 67, 72], G: [62, 67, 71], Am: [64, 69, 72], F: [65, 69, 72] })
  expect(shapes(65, 89)).toEqual({ C: [67, 72, 76], G: [67, 71, 74], Am: [69, 72, 76], F: [69, 72, 77] })
})
test('keyboards that end too low or start too high go without', () => {
  expect(make(20, 36, 60)).toBeNull()
  expect(make(20, 72, 96)).toBeNull()
})
test.each([[10, 2, 4], [20, 4, 4], [40, 6, 16]])('%i long: %i pairs back and forth, then %i chords in sequence', (length, pairs, sequence) => {
  for (let seed = 1; seed <= 50; seed++) {
    const names = make(length, 21, 108, seed)!.steps.map((s) => root(s.label))
    expect(names.length).toBe(pairs * 4 + sequence)
    names.forEach((n, i) => { if (i) expect(n).not.toBe(names[i - 1]) })
    const seen = new Set<string>()
    for (let p = 0; p < pairs; p++) {
      const [a, b, c, d] = names.slice(p * 4, p * 4 + 4)
      expect([c, d]).toEqual([a, b])
      seen.add([a, b].sort().join())
    }
    expect(seen.size).toBe(pairs)
    for (let i = pairs * 4; i < names.length; i++) expect(names[i]).toBe(LOOP[(LOOP.indexOf(names[i - 1]) + 1) % 4])
  }
})
test.each([[60, 84], [65, 89]])('the shapes for keys %i to %i can be told apart by ear, even when chords overlap', (low, high) => {
  const steps = make(20, low, high)!.steps.map((s) => s.notes.map((n) => n.midi))
  for (const hold of [0.9, 1.6]) {
    const strikes = steps.flatMap((s, i) => s.map((midi) => ({ at: 0.4 + i * 1.2, midi, release: 0.4 + i * 1.2 + hold })))
    expect(play(steps, render(strikes, 1 + steps.length * 1.2, { seed: 7 }))).toMatchObject({ step: steps.length, wrong: [] })
  }
})
