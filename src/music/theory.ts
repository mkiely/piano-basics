export type StaffName = 'treble' | 'bass'
export interface Note {
  letter: number // 0 = C … 6 = B
  alter: number // -1 flat, 0 natural, 1 sharp
  octave: number
  midi: number
}

const LETTERS = 'CDEFGAB'
const SEMITONES = [0, 2, 4, 5, 7, 9, 11]
const ACCIDENTALS: Record<number, string> = { [-2]: '♭♭', [-1]: '♭', 0: '', 1: '♯', 2: '𝄪' }
const ASCII: Record<number, string> = { [-2]: 'bb', [-1]: 'b', 0: '', 1: '#', 2: '##' }

function make(letter: number, alter: number, octave: number): Note {
  return { letter, alter, octave, midi: 12 * (octave + 1) + SEMITONES[letter] + alter }
}

/** Parse scientific pitch such as "C4", "F#3" or "Bb5". */
export function note(text: string): Note {
  const m = /^([A-G])(#{0,2}|b{0,2})(-?\d)$/.exec(text)
  if (!m) throw new Error(`Bad note: ${text}`)
  const alter = m[2].startsWith('#') ? m[2].length : -m[2].length
  return make(LETTERS.indexOf(m[1]), alter, Number(m[3]))
}

export const midiOf = (text: string) => note(text).midi

/** Counts letter names upward, so it is also the vertical position on a staff. */
export const position = (n: Note) => n.octave * 7 + n.letter
/** The names of intervals, by how many letters they span. */
export const ORDINAL = ['', '', '2nd', '3rd', '4th', '5th', '6th', '7th', 'octave']
export const pitchName = (n: Note) => LETTERS[n.letter] + (ACCIDENTALS[n.alter] ?? '')
export const fullName = (n: Note) => pitchName(n) + n.octave
export const vexKey = (n: Note) => `${LETTERS[n.letter].toLowerCase()}${ASCII[n.alter] ?? ''}/${n.octave}`

/** Move by letter names and semitones, which keeps the spelling right (C up a minor third is E♭, not D♯). */
export function transpose(n: Note, steps: number, semitones: number): Note {
  const pos = position(n) + steps
  const letter = ((pos % 7) + 7) % 7
  const octave = Math.floor(pos / 7)
  const natural = 12 * (octave + 1) + SEMITONES[letter]
  return make(letter, n.midi + semitones - natural, octave)
}

const SHARP_SPELLING = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]]
const FLAT_SPELLING = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [4, -1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]]

export function fromMidi(midi: number, preferFlats = false): Note {
  const [letter, alter] = (preferFlats ? FLAT_SPELLING : SHARP_SPELLING)[midi % 12]
  return make(letter, alter, Math.floor(midi / 12) - 1)
}

export type Quality = 'major' | 'minor' | 'dim' | 'dom7'
const CHORDS: Record<Quality, [number, number][]> = {
  major: [[0, 0], [2, 4], [4, 7]],
  minor: [[0, 0], [2, 3], [4, 7]],
  dim: [[0, 0], [2, 3], [4, 6]],
  dom7: [[0, 0], [2, 4], [4, 7], [6, 10]],
}
const SUFFIX: Record<Quality, string> = { major: '', minor: 'm', dim: 'dim', dom7: '7' }

export function chord(root: Note, quality: Quality, inversion = 0): { notes: Note[]; label: string } {
  const notes = CHORDS[quality].map(([steps, semis]) => transpose(root, steps, semis))
  for (let i = 0; i < inversion; i++) notes.push(transpose(notes.shift()!, 7, 12))
  const label = pitchName(root) + SUFFIX[quality] + (inversion ? `/${pitchName(notes[0])}` : '')
  return { notes, label }
}

const IN_WORDS: Record<string, string> = { '': 'major', m: 'minor', dim: 'diminished', 7: 'seventh' }
/** A label from `chord` in words, such as ["G major", "over B"] for G/B. Undefined for other labels, such as "3rd". */
export function chordInWords(label: string): string[] | undefined {
  const [, root, suffix, lowest] = /^([A-G][♯♭]?)(m|dim|7)?(?:\/([A-G][♯♭]?))?$/.exec(label) ?? []
  return root ? [`${root} ${IN_WORDS[suffix ?? '']}`, ...(lowest ? [`over ${lowest}`] : [])] : undefined
}

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11, 12],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10, 12],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11, 12],
}
export type ScaleKind = keyof typeof SCALES
export const scale = (tonic: Note, kind: ScaleKind) =>
  SCALES[kind].map((semis, i) => transpose(tonic, i, semis))

const BLACK = new Set([1, 3, 6, 8, 10])
export const isBlack = (midi: number) => BLACK.has(midi % 12)

/** The white keys from one note to another. */
export function whiteKeys(from: string, to: string): Note[] {
  const [low, high] = [position(note(from)), position(note(to))]
  return Array.from({ length: high - low + 1 }, (_, i) => make((low + i) % 7, 0, Math.floor((low + i) / 7)))
}

export const frequency = (midi: number, tuningCents = 0) => 440 * 2 ** ((midi - 69) / 12 + tuningCents / 1200)

/** A major key and its relative minor, which share a key signature. */
export interface KeyPair {
  major: Note
  minor: Note
  /** How many sharps, or flats when negative. */
  signature: number
}
/** Twelve places clockwise from C. Three of them have two spellings, the simpler first. */
export const circleOfFifths: KeyPair[][] = Array.from({ length: 12 }, (_, place) =>
  [place, place - 12].filter((n) => Math.abs(n) <= 7).sort((a, b) => Math.abs(a) - Math.abs(b)).map((n) => {
    const major = transpose(note('C4'), n * 4, n * 7)
    return { major, minor: transpose(major, -2, -3), signature: n }
  }))

/** The seven letters, beginning with any of them. A step of -1 goes backwards and 2 skips every other letter. */
export function alphabetFrom(start: string, step = 1): string[] {
  const letters = 'ABCDEFG'
  return Array.from(letters, (_, i) => letters[(letters.indexOf(start) + i * (step + 7)) % 7])
}
