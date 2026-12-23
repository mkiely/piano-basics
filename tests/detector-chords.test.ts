import { expect, test } from 'vitest'
import { chords, strike } from './chord-cases.ts'
import { play, render } from './piano.ts'

test('accepts chords with uneven touch', () => {
  const bad = chords.filter((c, i) => {
    const r = play([c], strike(c, i + 1))
    return r.step !== 1 || r.wrong.length > 0
  })
  expect(bad).toEqual([])
})
test('accepts a chord built up one held note at a time', () => {
  const audio = render([60, 64, 67].map((midi, i) => ({ at: 0.5 + i * 0.6, midi })), 3)
  expect(play([[60, 64, 67]], audio).step).toBe(1)
})
