import { expect, test } from 'vitest'
import { askFor, isUnheard } from '../src/by-ear.ts'
import { lessons, PHRASE, type Context } from '../src/music/lessons.ts'
import { SIGHT_KEYS, signature, tonicLetter } from '../src/music/signatures.ts'
import { fullName, position } from '../src/music/theory.ts'
import { onItsOwn } from '../src/progress.ts'
import { play, render, rng } from './piano.ts'

const context = (seed: number, change: Partial<Context> = {}): Context => ({ random: rng(seed), length: 20, weight: () => 0, range: { low: 21, high: 108 }, ...change })
const make = (id: string, seed: number, change?: Partial<Context>) => lessons.find((l) => l.id === id)!.generate(context(seed, change))!

test('step or skip labels each second note with its distance from the first', () => {
  for (const [id, clef] of [['steps-skips-right', 'treble'], ['steps-skips-left', 'bass']]) {
    expect(lessons.find((l) => l.id === id)!.clef).toBe(clef)
    const labels = new Set<string>()
    for (let seed = 1; seed <= 20; seed++) {
      const { steps } = make(id, seed)
      for (let i = 0; i < steps.length; i += 2) {
        const [from, to] = [steps[i], steps[i + 1]]
        const size = Math.abs(position(to.notes[0]) - position(from.notes[0])) + 1
        expect(from.label).toBeUndefined()
        expect(to.label).toBe({ 2: '2nd', 3: '3rd' }[size])
        labels.add(`${to.label} ${to.notes[0].midi > from.notes[0].midi}`)
      }
    }
    expect(labels.size).toBe(4)
  }
})
test('a label about the note before is dropped when the note is practised alone', () => {
  const [, second] = make('steps-skips-right', 1).steps
  expect(onItsOwn(second)).toEqual({ notes: second.notes, label: undefined, fingers: undefined })
  expect(onItsOwn(make('major', 1).steps[0]).label).toBeTruthy()
})

test('five fingers in a key start with the key note, go up and down, and end at home', () => {
  for (const key of SIGHT_KEYS) for (let seed = 1; seed <= 20; seed++) for (const length of [10, 20, 40]) {
    const { steps, key: got } = make('five-finger-keys', seed, { key, length })
    const notes = steps.map((s) => s.notes[0])
    const at = notes.map((n) => position(n) - position(notes[0]))
    expect([got, steps.length, at.at(-1)], `${key} ${seed}`).toEqual([key, length === 10 ? 9 : length, 0])
    expect(notes[0].letter).toBe(tonicLetter(key))
    expect(at.slice(0, 9)).toEqual([0, 1, 2, 3, 4, 3, 2, 1, 0])
    steps.forEach((s, i) => {
      expect(s.fingers).toEqual([at[i] + 1])
      expect(s.notes[0].alter + 0).toBe(signature[key][s.notes[0].letter] ?? 0)
      if (i) expect(Math.abs(at[i] - at[i - 1])).toBeGreaterThan(0)
      if (i) expect(Math.abs(at[i] - at[i - 1])).toBeLessThanOrEqual(2)
    })
  }
})

test('every left-hand interval can be told by ear, straight after another', () => {
  const pairs = new Map<string, number[]>()
  for (let seed = 1; seed <= 60; seed++) for (const { notes } of make('intervals-left', seed).steps) pairs.set(notes.map(fullName).join(' '), notes.map((n) => n.midi))
  expect(pairs.size).toBeGreaterThanOrEqual(24)
  const steps = [...pairs.values()]
  const strikes = steps.flatMap((s, i) => s.map((midi) => ({ at: 0.4 + i * 0.9, midi, release: 1.05 + i * 0.9 })))
  expect(play(steps, render(strikes, 0.8 + steps.length * 0.9, { seed: 11 }))).toMatchObject({ step: steps.length, wrong: [] })
})
test('one note of a left-hand interval is not enough', () => {
  const steps = [...new Map(make('intervals-left', 2).steps.map((s) => [s.notes.map((n) => n.midi).join(), s.notes.map((n) => n.midi)])).values()]
  for (const pair of steps) for (const midi of pair) expect(play([pair], render([{ at: 0.4, midi }], 1.8)).step, `${midi} of ${pair}`).toBe(0)
})

test('echo asks for whole phrases, and shows only where each one starts', () => {
  const { steps } = make('echo', 3)
  expect(steps.length % PHRASE).toBe(0)
  const unheard = (index: number, showKeys = false) => [0, 1, 2, 3, 4, 5].map((at) => isUnheard(at, { index, showKeys }))
  expect(unheard(0)).toEqual([false, true, true, false, true, true])
  // Each note appears once it has been played, or when the keys give it away.
  expect(unheard(2)).toEqual([false, false, true, false, true, true])
  expect(unheard(1, true)).toEqual([false, false, true, false, true, true])
})
test('echo says which note is next, also when a test cuts the last phrase short', () => {
  expect([0, 1, 2].map((i) => askFor(i, 8, 'E4'))).toEqual(['Play the 3 notes back, starting on E4', 'Now the second note', 'Now the third note'])
  expect([askFor(6, 8, 'C4'), askFor(6, 7, 'C4')]).toEqual(['Play the 2 notes back, starting on C4', 'Play it back: C4'])
})
