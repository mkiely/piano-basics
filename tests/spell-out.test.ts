import { expect, test } from 'vitest'
import { defaults } from '../src/data.ts'
import { describe as nameOf, hasKey, lessons } from '../src/music/lessons.ts'
import { chordInWords, note, type Note } from '../src/music/theory.ts'
import { needsSecondLine, staffLayout } from '../src/ui/staff-layout.ts'
import { find, make } from './made.ts'

test('chords are written in words, with the lowest note when it is not the root', () => {
  expect(chordInWords('C')).toEqual(['C major'])
  expect(chordInWords('F♯m')).toEqual(['F♯ minor'])
  expect(chordInWords('B♭/D')).toEqual(['B♭ major', 'over D'])
  expect(chordInWords('Cm/E♭')).toEqual(['C minor', 'over E♭'])
  expect(chordInWords('D7/F♯')).toEqual(['D seventh', 'over F♯'])
  expect(chordInWords('Bdim')).toEqual(['B diminished'])
})

test('labels that are not chords stay as they are', () => {
  for (const label of ['2nd', '7th', 'octave', 'bar 4', 'C/E (1st)']) expect(chordInWords(label), label).toBeUndefined()
  expect(nameOf({ notes: [note('C4'), note('E4')], label: '3rd' }, true)).toBe('3rd')
})

test('every chord label a lesson makes can be written in words', () => {
  for (const lesson of lessons.filter((l) => l.group === 'chords'))
    for (const step of make(lesson.id, 3).steps.filter((s) => s.label)) expect(chordInWords(step.label!), `${lesson.id} ${step.label}`).toBeDefined()
})

test('the message names a chord in words only when asked', () => {
  const step = { notes: ['B3', 'D4', 'G4'].map(note), label: 'G/B' }
  expect(nameOf(step)).toBe('G/B')
  expect(nameOf(step, true)).toBe('G major over B')
})

test('a key is named only in lessons that are in one', () => {
  for (const id of ['g-major', 'a-minor', 'progressions', 'cadence', 'cadence-left', 'accompaniment', 'sight-five', 'name-treble']) expect(hasKey(find(id)), id).toBe(true)
  // Drawn with the empty signature of C, but with chords and notes from anywhere.
  for (const id of ['major', 'minor', 'inversions', 'sevenths', 'accidentals', 'treble']) expect(hasKey(find(id)), id).toBe(false)
  // Any lesson with a signature is in its key.
  for (const lesson of lessons) if (make(lesson.id, 2).key !== 'C') expect(hasKey(lesson), lesson.id).toBe(true)
})

test('the staff makes room for the words only when they are needed', () => {
  const at = (...names: string[]): { notes: Note[] } => ({ notes: names.map(note) })
  const root = [{ ...at('C4', 'E4', 'G4'), label: 'C' }]
  const turned = [{ ...at('E4', 'G4', 'C5'), label: 'C/E' }]
  expect([needsSecondLine(root), needsSecondLine(turned)]).toEqual([false, true])
  const plain = staffLayout('treble', turned, true)
  expect(staffLayout('treble', turned, true, [], { second: true }).top).toBeGreaterThan(plain.top)
  expect(staffLayout('treble', turned, true, [], {})).toEqual(plain)
})

test('it is on unless the player turned it off', () => {
  expect(defaults.spellOut).toBe(true)
})
