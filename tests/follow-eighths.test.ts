import { expect, test } from 'vitest'
import { all, exercise, follow } from './follow-cases.ts'

/** The top tempo for eighth notes in `pace.ts`. */
const BPM = 80

test.each(['bass', 'sight-octave', 'chord-melody', 'holding', 'accompaniment', 'broken-left'])('%s is heard in mixed rhythms with eighth notes', (id) => {
  const steps = exercise(id, 12, 3)
  const { heard, missed } = follow(steps, BPM, { rhythm: 'eighths', seed: 3, offset: (i) => (i % 2 ? 0.06 : -0.05) })
  expect(missed).toEqual([])
  expect(heard.sort((a, b) => a - b)).toEqual(all(steps))
})
test('a wrong eighth note is missed, and its neighbours are not', () => {
  const steps = exercise('sight-octave', 12, 3)
  expect(follow(steps, BPM, { rhythm: 'eighths', seed: 3, played: (m, i) => (i === 5 ? m + 1 : m) }).missed).toEqual([5])
})
