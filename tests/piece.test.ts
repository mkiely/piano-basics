import { expect, test } from 'vitest'
import { checked } from '../src/music/lessons.ts'
import { barsAfter, describeLimits, prepare, type Piece } from '../src/music/piece.ts'

const FULL = { low: 21, high: 108 }
const piece = (...steps: string[]): Piece => ({
  title: 'Test', bars: steps.length, firstBar: 1, keys: [{ bar: 0, key: 'C' }], found: {},
  steps: steps.map((s, bar) => ({ bar, notes: s.split(' ').map((name) => ({ name, staff: Number(name.at(-1)) < 4 ? 'bass' : 'treble' })) })),
})
const plan = (p: Piece, range = FULL) => prepare(p, range).music!.exercise.steps.map((s) => ({ drawn: s.notes.length, checks: checked(s).map((n) => n.midi) }))

test('only the lower note of an octave is checked, and both are drawn', () => {
  expect(plan(piece('C3 C4', 'C3 G4', 'C3 E3 G3 C4', 'C3 E3'))).toEqual([
    { drawn: 2, checks: [48] }, { drawn: 2, checks: [48] }, { drawn: 4, checks: [48, 52, 55] }, { drawn: 2, checks: [48, 52] }])
  const p = piece('C3 C4', 'C3 E3')
  expect(describeLimits(p, prepare(p, FULL))[0]).toMatch(/^In 1 place, only the lower notes are checked/)
})
test('something is always checked', () => {
  for (let low = 36; low <= 60; low++) for (const gaps of [[12], [12, 24], [12, 19, 24, 28], [7, 12, 19]]) {
    const notes = [0, ...gaps].map((g) => low + g).filter((m) => m <= 84)
    const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
    expect(plan(piece(notes.map((m) => NAMES[m % 12] + (Math.floor(m / 12) - 1)).join(' ')))[0].checks).toContain(low)
  }
})
test('notes that cannot be heard are left out, so the upper note of a low octave is checked', () => {
  const p = piece('C1 C2', 'E7', 'C4')
  expect(plan(p)).toEqual([{ drawn: 1, checks: [36] }, { drawn: 1, checks: [60] }])
  expect(prepare(p, FULL)).toMatchObject({ outOfRange: 2, offKeyboard: 0, partly: 0 })
})
test('notes beyond the player\'s keyboard are left out', () => {
  const p = piece('C3 C4', 'C2')
  expect(plan(p, { low: 48, high: 84 })).toEqual([{ drawn: 2, checks: [48] }])
  expect(prepare(p, { low: 48, high: 84 }).offKeyboard).toBe(1)
  expect(prepare(p, { low: 72, high: 84 }).music).toBeNull()
})
test('some bars start in the key they are in', () => {
  const p = { ...piece('C4', 'D4', 'E4', 'F4'), keys: [{ bar: 0, key: 'C' as const }, { bar: 2, key: 'G' as const }] }
  expect(prepare(p, FULL, 2, 3)).toMatchObject({ keyChanges: false, music: { clef: 'treble', exercise: { key: 'G', steps: [{ bar: 3 }, { bar: 4 }] } } })
  expect(prepare(p, FULL, 1, 2)).toMatchObject({ keyChanges: true, music: { exercise: { key: 'C' } } })
})
test('the next bars are as many again, up to the end', () => {
  const p = piece('C4', 'D4', 'E4', 'F4', 'G4')
  expect([barsAfter(p, 0, 1), barsAfter(p, 2, 3), barsAfter(p, 3, 4), barsAfter(p, 0, 4)]).toEqual([{ from: 2, to: 3 }, { from: 4, to: 4 }, null, null])
})
