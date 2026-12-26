import { expect, test } from 'vitest'
import { MAJOR_STEPS, namingSteps, plainLetters, scaleFixes } from '../src/music/building.ts'
import { FLAT_KEYS, SHARP_KEYS, spell } from '../src/music/harmony.ts'
import { keyTitle } from '../src/music/signatures.ts'
import { note, pitchName, scale } from '../src/music/theory.ts'

test('scales start from plain letters', () => {
  expect(spell(plainLetters(note('D4')))).toBe('D E F G A B C D')
  expect(spell(plainLetters(note('Eb4')))).toBe('E♭ F G A B C D E♭')
  expect(plainLetters(note('Bb4')).map((n) => n.midi)).toEqual([70, 72, 74, 76, 77, 79, 81, 82])
})
test('the fixes say what is wrong and lead to the scale', () => {
  expect(scaleFixes(note('C4'))).toEqual([])
  expect(scaleFixes(note('D4'))).toEqual(['E to F is a half step, but step 2 should be whole. So F becomes F♯.', 'B to C is a half step, but step 6 should be whole. So C becomes C♯.'])
  expect(scaleFixes(note('F4'))).toEqual(['A to B is a whole step, but step 3 should be half. So B becomes B♭.'])
  expect(scaleFixes(note('Eb4'))[1]).toBe('A♭ to B is three half steps, but step 4 should be whole. So B becomes B♭.')
  for (const tonic of ['C', 'G', 'D', 'A', 'E', 'B', 'F', 'Bb', 'Eb', 'Ab', 'Db']) {
    const notes = scale(note(`${tonic}4`), 'major')
    expect(notes.slice(1).map((n, i) => n.midi - notes[i].midi)).toEqual(MAJOR_STEPS)
    expect(scaleFixes(note(`${tonic}4`)).join()).not.toMatch(/undefined/)
  }
})
test('naming a key ends at the key', () => {
  for (const key of ['C', ...SHARP_KEYS, ...FLAT_KEYS] as typeof SHARP_KEYS) expect(namingSteps(key).at(-1)).toContain(keyTitle(key))
  expect(namingSteps('Eb')[1]).toBe('The last one is A♭, and the one before it is E♭.')
})
test('the newest sharp is note 7 and the newest flat is note 4, as the key signature page explains', () => {
  const at = (key: string, i: number) => pitchName(scale(note(`${key}4`), 'major')[i])
  for (const key of SHARP_KEYS) expect(namingSteps(key)[1]).toContain(at(key, 6))
  for (const key of FLAT_KEYS.slice(1)) expect(namingSteps(key)[1]).toContain(`The last one is ${at(key, 3)}`)
  // Each flat names the next key.
  FLAT_KEYS.slice(1).forEach((key, i) => expect(at(FLAT_KEYS[i], 3)).toBe(at(key, 0)))
})
