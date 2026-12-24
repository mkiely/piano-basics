import { expect, test } from 'vitest'
import { all, exercise, follow } from './follow-cases.ts'

test.each(['major', 'together', 'chord-melody', 'holding', 'cadence', 'cadence-left', 'inversions-left', 'sight-together'])('%s is heard at the fastest tempo', (id) => {
  const steps = exercise(id)
  const { heard, missed } = follow(steps, 120)
  expect(missed).toEqual([])
  expect(heard.sort((a, b) => a - b)).toEqual(all(steps))
})
