import { expect, test } from 'vitest'
import { alphabetFrom, chord, circleOfFifths, fromMidi, fullName, note, pitchName, scale, vexKey } from '../src/music/theory.ts'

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
test('the circle of fifths names every key and its sharps or flats', () => {
  expect(circleOfFifths.map((keys) => keys.map((k) => pitchName(k.major)).join('/')).join(' ')).toBe('C G D A E B/C♭ F♯/G♭ D♭/C♯ A♭ E♭ B♭ F')
  expect(circleOfFifths.map((keys) => keys.map((k) => pitchName(k.minor)).join('/')).join(' ')).toBe('A E B F♯ C♯ G♯/A♭ D♯/E♭ B♭/A♯ F C G D')
  for (const { major, signature } of circleOfFifths.flat())
    expect(scale(major, 'major').slice(0, 7).reduce((sum, n) => sum + n.alter, 0), pitchName(major)).toBe(signature)
})
test('the alphabet goes round from any letter', () => {
  expect([...'ABCDEFG'].map((l) => alphabetFrom(l).join(''))).toEqual(['ABCDEFG', 'BCDEFGA', 'CDEFGAB', 'DEFGABC', 'EFGABCD', 'FGABCDE', 'GABCDEF'])
})
test('the alphabet goes backwards and in skips', () => {
  expect(alphabetFrom('G', -1).join('')).toBe('GFEDCBA')
  expect(alphabetFrom('C', -1).join('')).toBe('CBAGFED')
  expect(alphabetFrom('A', 2).join('')).toBe('ACEGBDF')
  expect(alphabetFrom('E', 2).join('')).toBe('EGBDFAC')
})
