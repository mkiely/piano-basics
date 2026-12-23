import { expect, test } from 'vitest'
import { COUNTING, DOTS, fraction, TIMES, VALUES } from '../src/music/rhythm.ts'

test('each note value is half the one before, and its rest is as long', () => {
  VALUES.forEach((v) => {
    expect(fraction(v.length) * v.count).toBe(1)
    expect(fraction(v.rest)).toBe(fraction(v.length))
  })
  expect(fraction('hd')).toBe(3 / 4)
})
test('every example bar adds up to its time signature', () => {
  for (const { time, notes, counts } of [...COUNTING, ...DOTS, ...TIMES.map((t) => t.bar)]) {
    const [beats, value] = time.split('/').map(Number)
    expect(notes.reduce((sum, n) => sum + fraction(n), 0), `${time} ${notes}`).toBe(beats / value)
    expect(counts.length).toBe(notes.length)
  }
})
