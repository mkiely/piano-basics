/** How keys, chords and intervals are built, for the theory pages and worksheets. */
import { keyTitle, notesIn, signature, tonicLetter, type KeyName } from './signatures.ts'
import { chord, note, pitchName, position, transpose, type Note, type Quality } from './theory.ts'

/** The order in which a signature adds its letters. */
export const ORDER = { sharps: 'FCGDAEB', flats: 'BEADGCF' }
/** Major keys by their number of sharps and flats, up to the seven that beginners meet first on each side. */
export const SHARP_KEYS: KeyName[] = ['G', 'D', 'A', 'E', 'B', 'F#', 'C#']
export const FLAT_KEYS: KeyName[] = ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb']

export const INTERVALS = ['Minor 2nd', 'Major 2nd', 'Minor 3rd', 'Major 3rd', 'Perfect 4th', 'Tritone', 'Perfect 5th', 'Minor 6th', 'Major 6th', 'Minor 7th', 'Major 7th', 'Octave']
  .map((name, i) => {
    const halfSteps = i + 1
    // Letters to count up, so that each is spelled as its number says. A tritone from C is written as F sharp here.
    const letters = [1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7][i]
    return { name, halfSteps, from: note('C4'), to: transpose(note('C4'), letters, halfSteps) }
  })

/** How far apart two notes are written, counting both ends. */
export const size = (a: Note, b: Note) => Math.abs(position(a) - position(b)) + 1

export interface Numbered { numeral: string; root: Note; quality: Quality; notes: Note[]; label: string }
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
/** The seven triads that use only the notes of a key. In minor, V is major, because of the raised seventh. */
export function chordsIn(key: KeyName): Numbered[] {
  const minor = key.endsWith('m')
  return notesIn(key, tonicLetter(key), 4, 7).map((root, i, all) => {
    const third = all[(i + 2) % 7]
    const fifth = all[(i + 4) % 7]
    const above = (n: Note) => (n.midi - root.midi + 24) % 12
    const quality: Quality = minor && i === 4 ? 'major' : above(fifth) === 6 ? 'dim' : above(third) === 4 ? 'major' : 'minor'
    const { notes, label } = chord(root, quality)
    return { numeral: quality === 'major' ? NUMERALS[i] : NUMERALS[i].toLowerCase() + (quality === 'dim' ? '°' : ''), root, quality, notes, label: quality === 'dim' ? `${pitchName(root)}°` : label }
  })
}

/** The minor key with the same signature, or the major key for a minor one. */
export function relative(key: KeyName): KeyName {
  const count = (k: KeyName) => Object.values(signature[k]).reduce((a, b) => a + b, 0)
  return (Object.keys(signature) as KeyName[]).find((k) => k.endsWith('m') !== key.endsWith('m') && count(k) === count(key))!
}
export const shortKey = (key: KeyName) => keyTitle(key).replace(/ major$/, '')

export const spell = (notes: Note[]) => notes.map(pitchName).join(' ')
