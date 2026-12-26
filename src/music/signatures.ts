import { plural } from '../words.ts'
import { circleOfFifths, note, pitchName, type Note } from './theory.ts'

type Major = 'C' | 'G' | 'D' | 'A' | 'E' | 'B' | 'F#' | 'C#' | 'F' | 'Bb' | 'Eb' | 'Ab' | 'Db' | 'Gb' | 'Cb'
type Minor = 'Am' | 'Em' | 'Bm' | 'F#m' | 'C#m' | 'G#m' | 'D#m' | 'A#m' | 'Dm' | 'Gm' | 'Cm' | 'Fm' | 'Bbm' | 'Ebm' | 'Abm'
/** Every key with up to seven sharps or flats, named as VexFlow names them. */
export type KeyName = Major | Minor

const LETTERS = 'CDEFGAB'
/** The order in which a signature adds its letters. */
export const ORDER = { sharps: 'FCGDAEB', flats: 'BEADGCF' }
function altered(count: number): Record<number, number> {
  const letters = ORDER[count > 0 ? 'sharps' : 'flats'].slice(0, Math.abs(count))
  return Object.fromEntries([...letters].map((l) => [LETTERS.indexOf(l), Math.sign(count)]))
}
const ascii = (n: Note) => pitchName(n).replace('♯', '#').replace('♭', 'b')

/** The letters each key raises (1) or lowers (-1), counted from C. */
export const signature = Object.fromEntries(circleOfFifths.flat().flatMap(({ major, minor, signature: count }) =>
  [[ascii(major), altered(count)], [`${ascii(minor)}m`, altered(count)]])) as Record<KeyName, Record<number, number>>

export const isKeyName = (v: unknown): v is KeyName => typeof v === 'string' && Object.hasOwn(signature, v)
export const usesFlats = (key: KeyName) => Object.values(signature[key]).some((alter) => alter < 0)
/** Its sharps or flats in the order they are written, such as F♯ and C♯. */
export function signs(key: KeyName): string[] {
  const flats = usesFlats(key)
  return [...ORDER[flats ? 'flats' : 'sharps']].slice(0, Object.keys(signature[key]).length).map((letter) => letter + (flats ? '♭' : '♯'))
}

/** Such as "B♭ major". */
export const keyTitle = (key: KeyName) => `${key[0]}${{ '#': '♯', b: '♭' }[key[1]] ?? ''} ${key.endsWith('m') ? 'minor' : 'major'}`
/** Such as "2 flats". */
export function signatureTitle(key: KeyName) {
  const count = Object.keys(signature[key]).length
  return count ? plural(count, usesFlats(key) ? 'flat' : 'sharp') : 'no sharps or flats'
}

/** Neighbouring notes of a key going up from a letter, with its sharps and flats. Minor keys are natural minor, so nothing needs an accidental. */
export function notesIn(key: KeyName, letter: number, octave: number, count: number): Note[] {
  return Array.from({ length: count }, (_, i) => {
    const at = (letter + i) % 7
    const alter = signature[key][at] ?? 0
    return note(`${LETTERS[at]}${alter > 0 ? '#' : alter < 0 ? 'b' : ''}${octave + Math.floor((letter + i) / 7)}`)
  })
}
export const tonicLetter = (key: KeyName) => LETTERS.indexOf(key[0])

/** The keys to sight-read in, adding one sharp or flat at a time. */
export const SIGHT_KEYS: KeyName[] = ['C', 'G', 'F', 'D', 'Bb', 'A', 'Eb', 'Am', 'Em', 'Dm', 'Bm', 'Gm', 'F#m', 'Cm']
