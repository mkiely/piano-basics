import { expect, test } from 'vitest'
import { beatsPerStep, countInFor, placeInBar } from '../src/music/pace.ts'
import { exercise } from './follow-cases.ts'

test('only lessons made of chords or pairs get two beats a step', () => {
  for (const id of ['major', 'together', 'contrary', 'intervals']) expect(beatsPerStep(exercise(id)), id).toBe(2)
  for (const id of ['first-notes', 'broken', 'chord-melody', 'holding']) expect(beatsPerStep(exercise(id)), id).toBe(1)
})
test('the count-in is whole bars of at least three beats', () => {
  expect([1, 2, 3, 4, 8].map(countInFor)).toEqual([3, 4, 3, 4, 8])
})
test('beats before the music count up to its first bar', () => {
  expect([-4, -3, -2, -1, 0, 1, 4].map((b) => placeInBar(b, 4))).toEqual([0, 1, 2, 3, 0, 1, 0])
})
