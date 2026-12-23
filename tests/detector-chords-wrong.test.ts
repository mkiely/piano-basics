import { expect, test } from 'vitest'
import { chords, strike } from './chord-cases.ts'
import { play } from './piano.ts'

test('rejects chords with one note a semitone off', () => {
  const bad: string[] = []
  chords.forEach((c, i) =>
    c.forEach((m, j) => {
      const off = (i + j) % 2 ? 1 : -1
      const played = c.map((x) => (x === m ? x + off : x))
      if (play([c], strike(played, i + 1)).step) bad.push(`${c} played ${played}`)
    }))
  expect(bad).toEqual([])
})
