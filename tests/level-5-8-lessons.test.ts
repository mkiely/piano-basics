import { expect, test } from 'vitest'
import { lessons, PHRASE, type Context, type Step } from '../src/music/lessons.ts'
import { fullName, position } from '../src/music/theory.ts'
import { followed } from './heard-cases.ts'
import { play, render, rng } from './piano.ts'

const context = (seed: number, change: Partial<Context> = {}): Context => ({ random: rng(seed), length: 20, weight: () => 0, range: { low: 21, high: 108 }, ...change })
const make = (id: string, seed: number, change?: Partial<Context>) => lessons.find((l) => l.id === id)!.generate(context(seed, change))!
const seeds = Array.from({ length: 40 }, (_, i) => i + 1)
const midis = (s: Step) => s.notes.map((n) => n.midi)
const names = (s: Step) => s.notes.map(fullName).join(' ')
/** Every different thing a lesson asks for. */
const everything = (id: string) => [...new Map(seeds.flatMap((seed) => make(id, seed, { length: 40 }).steps).map((s) => [names(s), midis(s)])).values()]

test.each(['cadence', 'cadence-left', 'inversions-left'])('every chord of %s can be told by ear, and none passes with a note missing', (id) => {
  const all = everything(id)
  expect(all.length).toBeGreaterThanOrEqual(9)
  followed(all)
  for (const chord of all) for (const missing of chord)
    expect(play([chord], render(chord.filter((m) => m !== missing).map((midi) => ({ at: 0.4, midi })), 1.8)).step, `${chord} without ${missing}`).toBe(0)
})

test('left-hand inversions stay near the bass staff and use every shape', () => {
  const steps = seeds.flatMap((seed) => make('inversions-left', seed).steps)
  for (const s of steps) expect(midis(s)[0] >= 43 && midis(s)[2] <= 62, names(s)).toBe(true)
  const shapes = new Set(steps.map((s) => s.notes.slice(1).map((n, i) => position(n) - position(s.notes[i])).join()))
  expect(shapes).toEqual(new Set(['2,2', '2,3', '3,2']))
})

test('home and away uses the usual close shapes, starting and ending at home', () => {
  const shapes: Record<string, string[]> = { C: ['C4 E4 G4', 'C4 F4 A4', 'B3 F4 G4'], G: ['G4 B4 D5', 'G4 C5 E5', 'F♯4 C5 D5'], F: ['F4 A4 C5', 'F4 B♭4 D5', 'E4 B♭4 C5'] }
  for (const length of [10, 20, 40]) for (const seed of seeds) {
    const { key, steps } = make('cadence', seed, { length })
    const order = steps.map((s) => shapes[key].indexOf(names(s)))
    expect(order).not.toContain(-1)
    expect([order.length, order[0], order.at(-1)]).toEqual([length * 0.6, 0, 0])
    if (length > 10) expect(order.slice(0, 4)).toEqual([0, 1, 2, 0])
    // From IV to home or V7, and from V7 only home.
    order.forEach((chord, i) => { if (order[i - 1] === 2) expect(chord).toBe(0) })
  }
  expect(make('cadence', 1).steps.slice(0, 3).map((s) => s.fingers)).toEqual([[1, 3, 5], [1, 3, 5], [1, 4, 5]])
  expect(make('cadence-left', 1).steps.slice(0, 3).map((s) => s.fingers)).toEqual([[5, 3, 1], [5, 2, 1], [5, 2, 1]])
  expect(make('cadence', 1, { range: { low: 48, high: 72 } })).not.toBeNull()
})

test('an accompaniment keeps one pattern, and every chord in it is named once', () => {
  const patterns = new Set<string>()
  for (const seed of seeds) {
    const { steps } = make('accompaniment', seed)
    expect(steps.length % 4).toBe(0)
    const shapes = new Set<string>()
    for (let i = 0; i < steps.length; i += 4) {
      const four = steps.slice(i, i + 4)
      const sorted = [...new Set(four.map((s) => midis(s)[0]))].sort((a, b) => a - b)
      expect(sorted.length).toBe(3)
      shapes.add(four.map((s) => sorted.indexOf(midis(s)[0])).join(''))
      expect(four.map((s) => !!s.label)).toEqual([true, false, false, false])
    }
    expect(shapes.size).toBe(1)
    patterns.add([...shapes][0])
  }
  expect(patterns).toEqual(new Set(['0212', '0121']))
})

test('major or minor is only given away by the last note', () => {
  const kinds = new Set<string>()
  for (const seed of seeds) {
    const { steps } = make('major-minor-ear', seed)
    expect(steps.length % PHRASE).toBe(0)
    for (let i = 0; i < steps.length; i += PHRASE) {
      const [root, third, fifth] = steps.slice(i, i + PHRASE)
      expect([root.label, third.label, midis(fifth)[0] - midis(root)[0]]).toEqual([undefined, undefined, 7])
      const minor = midis(third)[0] - midis(root)[0] === 3
      expect(fifth.label!.endsWith('m')).toBe(minor)
      kinds.add(fifth.label!)
      if (i) expect(midis(steps[i - PHRASE])).not.toEqual(midis(root))
    }
  }
  // Each root in both kinds, so the first note never tells.
  expect(kinds.size).toBe(12)
})
test('playing the other kind of chord is caught', () => {
  const r = play([[60], [63], [67]], render([{ at: 0.4, midi: 60, release: 1 }, { at: 1.3, midi: 64, release: 1.9 }], 2.4))
  expect([r.step, r.wrong.map((w) => w.midi)]).toEqual([1, [64]])
})
