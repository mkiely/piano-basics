import { expect, test } from 'vitest'
import { FASTEST } from '../src/music/pace.ts'
import { all, exercise, follow } from './follow-cases.ts'

test.each(['major', 'together', 'chord-melody', 'holding'])('%s is heard at the fastest tempo', (id) => {
  const steps = exercise(id)
  const { heard, missed } = follow(steps, FASTEST)
  expect(missed).toEqual([])
  expect(heard.sort((a, b) => a - b)).toEqual(all(steps))
})
