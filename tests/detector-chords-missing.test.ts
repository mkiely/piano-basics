import { expect, test } from 'vitest'
import { chords, strike } from './chord-cases.ts'
import { play } from './piano.ts'

test('rejects chords with a missing note', () => {
  const bad: string[] = []
  chords.forEach((c, i) =>
    c.forEach((gone) => {
      if (play([c], strike(c.filter((m) => m !== gone), i + 1)).step) bad.push(`${c} without ${gone}`)
    }))
  expect(bad).toEqual([])
})
