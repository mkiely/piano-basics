import { expect, test } from 'vitest'
import { defaults, readData } from '../src/data.ts'
import { canReadNext, isHidden } from '../src/read-ahead.ts'

const now = { readAhead: true, ahead: true, first: false, mistakes: 0, showKeys: false, away: false }

test('a note read before its turn is hidden, until the player needs it', () => {
  expect(isHidden(now)).toBe(true)
  for (const change of [{ readAhead: false }, { ahead: false }, { first: true }, { mistakes: 1 }, { showKeys: true }, { away: true }])
    expect(isHidden({ ...now, ...change }), JSON.stringify(change)).toBe(false)
})

test('only the notes on the line in view can be read ahead', () => {
  const next = (start: number, end: number) => Array.from({ length: 10 }, (_, i) => i).filter((i) => canReadNext(i, start, end)).map((i) => i + 1)
  expect(next(0, 6)).toEqual([1, 2, 3, 4, 5])
  // A line's first note comes into view only as its turn comes. The last line is short, and nothing follows its last note.
  expect(next(6, 10)).toEqual([7, 8, 9])
})

test('a new line played before it is in view stays shown', () => {
  // Step 6 starts the next line. While the old one is still up, neither it nor step 7 has been seen.
  expect([canReadNext(5, 0, 6), canReadNext(6, 0, 6), canReadNext(6, 6, 12)]).toEqual([false, false, true])
})

test('the setting is off unless it was turned on', () => {
  expect(defaults.readAhead).toBe(false)
  expect(readData({}).data.readAhead).toBe(false)
  expect(readData({ readAhead: true })).toMatchObject({ data: { readAhead: true }, damaged: false })
  expect(readData({ readAhead: 1 })).toMatchObject({ data: { readAhead: false }, damaged: true })
})
