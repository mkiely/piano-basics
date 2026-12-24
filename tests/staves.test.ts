import { expect, test } from 'vitest'
import { STAVES, USUAL } from '../src/music/references.ts'
import { LANDMARKS, LEDGER, LINES_AND_SPACES } from '../src/music/staves.ts'
import { fullName, note, position } from '../src/music/theory.ts'
import { ledgerLines, OUTER } from '../src/ui/staff-layout.ts'

test('the lines and spaces fill each staff, from the bottom up', () => {
  for (const name of STAVES) {
    const { top, bottom } = OUTER[name]
    const [lines, spaces] = LINES_AND_SPACES.filter((e) => e.staff === name).map((e) => e.notes.map(position))
    expect(lines).toEqual([0, 2, 4, 6, 8].map((up) => bottom + up))
    expect(lines.at(-1)).toBe(top)
    expect(spaces).toEqual([1, 3, 5, 7].map((up) => bottom + up))
  }
})
test('middle C is one ledger line from either staff, and the examples end two lines out', () => {
  const middle = position(note('C4'))
  expect(STAVES.map((s) => ledgerLines(s, middle))).toEqual([[middle], [middle]])
  const [up, to, above, below] = LEDGER.map((e) => e.notes.map(position))
  expect(up).toEqual([middle, middle + 1, OUTER.treble.bottom])
  expect(to).toEqual([OUTER.bass.top, middle - 1, middle])
  expect(above.map((p) => ledgerLines('treble', p).length)).toEqual([1, 1, 2])
  expect(below.map((p) => ledgerLines('bass', p).length)).toEqual([2, 1, 1])
})
// The page describes them in words, so a change to the usual labels needs new words.
test('the landmarks are the usual labels, where the page says they are', () => {
  expect(new Set(LANDMARKS.map(fullName))).toEqual(new Set([...USUAL.bass, ...USUAL.treble]))
  const { treble, bass } = OUTER
  expect(LANDMARKS.map(position)).toEqual(
    [bass.bottom - 1, position(note('C3')), bass.top - 2, position(note('C4')), treble.bottom + 2, position(note('C5')), treble.top + 1])
})
