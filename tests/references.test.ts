import { expect, test } from 'vitest'
import { references } from '../src/music/references.ts'
import { fullName, note, position } from '../src/music/theory.ts'

const names = (...args: Parameters<typeof references>) => references(...args).map(fullName)

test('no note within a staff is more than two steps from a reference', () => {
  for (const [staff, low, high] of [['treble', 'C4', 'A5'], ['bass', 'E2', 'C4']] as const) {
    const at = references(staff, staff, 'C').map(position)
    for (let p = position(note(low)); p <= position(note(high)); p++)
      expect(Math.min(...at.map((r) => Math.abs(r - p))), `${staff} ${p}`).toBeLessThanOrEqual(2)
  }
})
test('both staves together label middle C once', () => {
  expect([...names('bass', 'grand', 'C'), ...names('treble', 'grand', 'C')]).toEqual(['F2', 'C3', 'F3', 'C4', 'G4', 'C5', 'G5'])
  expect(names('bass', 'bass', 'C')).toContain('C4')
})
test('labels follow the key signature', () => {
  expect(names('bass', 'bass', 'G')).toEqual(['F♯2', 'C3', 'F♯3', 'C4'])
  expect(names('treble', 'treble', 'D')).toEqual(['C♯4', 'G4', 'C♯5', 'G5'])
})
