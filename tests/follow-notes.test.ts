import { expect, test } from 'vitest'
import { FASTEST } from '../src/music/pace.ts'
import { all, exercise, follow } from './follow-cases.ts'

test.each(['sight-octave', 'ledger', 'alternating'])('%s is heard at a slow and at the fastest tempo', (id) => {
  const steps = exercise(id)
  for (const bpm of [60, FASTEST]) expect(follow(steps, bpm), `at ${bpm}`).toEqual({ heard: all(steps), missed: [] })
})
test('notes a little early or late still count', () => {
  const steps = exercise('sight-octave')
  for (const bpm of [60, 100]) expect(follow(steps, bpm, { offset: (i) => (i % 2 ? 0.12 : -0.1) }).missed, `at ${bpm}`).toEqual([])
})
