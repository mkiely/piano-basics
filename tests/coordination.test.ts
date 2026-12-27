import { expect, test } from 'vitest'
import { make, midis } from './made.ts'
import { play, render } from './piano.ts'

const seeds = Array.from({ length: 50 }, (_, i) => i + 1)

test('taking turns goes left, right, left, right', () => {
  for (const seed of seeds)
    make('alternating', seed).steps.forEach((s, i) => {
      expect(s.notes.length).toBe(1)
      expect(s.notes[0].midi < 60).toBe(i % 2 === 0)
    })
})
test('opposite directions mirrors the hands and avoids gaps that cannot be heard', () => {
  for (const seed of seeds) {
    const steps = make('contrary', seed).steps.map(midis)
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
    make(id, seed).steps.forEach((s, i, all) => {
      const hold = s.hold!.map((n) => n.midi)
      if (i % 4 === 0) expect(midis(s)).toEqual(expect.arrayContaining(hold))
      else {
        expect(s.hold).toBe(all[i - 1].hold)
        expect(s.notes.length).toBe(1)
        expect(s.notes[0].midi < 60).toBe(hold[0] >= 60)
      }
    })
})

/** Thirds, fifths and sixths, whole octaves aside. */
const BLENDS = [3, 4, 7, 8, 9]
const between = (a: number, b: number) => Math.abs(a - b) % 12
test('hands together never clash, even on a small keyboard', () => {
  for (const range of [{ low: 21, high: 108 }, { low: 48, high: 72 }, { low: 50, high: 67 }])
    for (const seed of seeds)
      for (const [left, right] of make('together', seed, { range }).steps.map(midis)) expect(BLENDS).toContain(between(left, right))
})
test('hold and move strikes two notes that blend, and settles before each change', () => {
  for (const seed of seeds)
    make('holding', seed).steps.forEach((s, i) => {
      if (i % 4 === 0) expect(BLENDS).toContain(between(s.notes[0].midi, s.notes[1].midi))
      if (i % 4 === 3) expect([0, ...BLENDS]).toContain(between(s.notes[0].midi, s.hold![0].midi))
    })
})
test('a melody over a chord starts and ends on notes of the chord', () => {
  for (const seed of seeds)
    make('chord-melody', seed).steps.forEach((s, i) => {
      if (i % 4 === 1 || i % 4 === 3) expect(s.hold!.map((n) => n.letter)).toContain(s.notes[0].letter)
    })
})

test('a wrong note is still caught while the other hand holds', () => {
  const audio = render([{ at: 0.4, midi: 48 }, { at: 0.4, midi: 62, release: 1.3 }, { at: 1.4, midi: 65, release: 2.2 }, { at: 2.4, midi: 64 }], 3.4)
  const r = play([[48, 62], [64]], audio, undefined, () => [48])
  expect(r.step).toBe(2)
  expect(r.wrong.map((w) => w.midi)).toEqual([65])
})
