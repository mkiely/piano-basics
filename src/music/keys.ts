import { fromMidi, isBlack, pitchName, type Note } from './theory.ts'

/** The key's name, or both names of a black key: sharp first, then flat. */
export const keyNames = (midi: number) => [...new Set([false, true].map((flats) => pitchName(fromMidi(midi, flats))))]

/** In words, because screen readers often skip ♯ and ♭. */
const inWords = (name: string) => name.replace('♯', ' sharp').replace('♭', ' flat')
export const spokenName = (n: Note) => inWords(pitchName(n))
export const spokenKey = (midi: number) => keyNames(midi).map(inWords).join(' or ')

export const keysBetween = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

export interface Span { from: number; to: number }

/** Each run of neighbouring black keys, which are always two or three together on a piano. */
export function blackGroups(from: number, to: number): Span[] {
  const groups: Span[] = []
  for (const m of keysBetween(from, to).filter(isBlack)) {
    const last = groups.at(-1)
    if (last && m - last.to === 2) last.to = m
    else groups.push({ from: m, to: m })
  }
  return groups
}

export interface KeyShape extends Span { midi: number; black: boolean }

/** Where each key's left and right edges are, counted in white keys from the left. Start and end on a white key. */
export function keyShapes(from: number, to: number): KeyShape[] {
  let whites = 0
  return keysBetween(from, to).map((midi) => {
    const black = isBlack(midi)
    return black ? { midi, black, from: whites - 0.31, to: whites + 0.31 } : { midi, black, from: whites, to: ++whites }
  })
}
