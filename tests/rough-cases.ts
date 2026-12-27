import { expect } from 'vitest'
import { chords } from './chord-cases.ts'
import { play, roughChord } from './piano.ts'

/** How uneven the overtones are: an ordinary piano and room, and a hard case. */
export const UNEVEN = 8
export const VERY_UNEVEN = 12

export const missed = (spread: number) => chords.filter((c, i) => !play([c], roughChord(c, i * 31 + 1, spread)).step)

export function expectNoFalseChords(spread: number, change: 'missing' | 'wrong') {
  const bad = chords.filter((c, i) => {
    const at = i % c.length
    const off = i % 2 ? 1 : -1
    const played = change === 'missing' ? c.filter((_, j) => j !== at) : c.map((m, j) => (j === at ? m + off : m))
    return play([c], roughChord(played, i * (change === 'missing' ? 77 : 55), spread)).step > 0
  })
  expect(bad).toEqual([])
}
