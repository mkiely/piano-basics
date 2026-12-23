import { expect, test } from 'vitest'
import { chord, fromMidi, fullName, note, pitchName, scale, vexKey } from '../src/music/theory.ts'

test('parses pitches', () => {
  expect(note('A4').midi).toBe(69)
  expect(note('C4').midi).toBe(60)
  expect(note('Bb3').midi).toBe(58)
  expect(vexKey(note('F#5'))).toBe('f#/5')
})
test('spells chords by letter', () => {
  expect(chord(note('C4'), 'minor').notes.map(fullName)).toEqual(['C4', 'E♭4', 'G4'])
  expect(chord(note('D4'), 'major').notes.map(fullName)).toEqual(['D4', 'F♯4', 'A4'])
  const inv = chord(note('G3'), 'major', 1)
  expect(inv.notes.map(fullName)).toEqual(['B3', 'D4', 'G4'])
  expect(inv.label).toBe('G/B')
})
test('spells scales by letter', () => {
  expect(scale(note('F4'), 'major').map(pitchName).join(' ')).toBe('F G A B♭ C D E F')
  expect(scale(note('A3'), 'harmonicMinor').map(pitchName).join(' ')).toBe('A B C D E F G♯ A')
})
test('names every midi note with the same pitch', () => {
  for (let m = 33; m <= 90; m++) for (const flats of [true, false]) expect(fromMidi(m, flats).midi).toBe(m)
})
