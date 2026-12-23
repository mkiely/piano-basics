import type { Clef } from './lessons.ts'
import { signature, type KeyName } from './signatures.ts'
import { note, type Note } from './theory.ts'

/**
 * Notes labelled on the staff so the others can be counted from them. The two staves mirror each other around middle C:
 * the line each clef marks, the C in the staff, and the first note past it on each side. From the bottom of the bass
 * staff to the top of the treble, nothing is more than two steps from one.
 */
const NOTES = { treble: ['C4', 'G4', 'C5', 'G5'], bass: ['F2', 'C3', 'F3', 'C4'] }

/** The labelled notes of one staff, with the key's sharps and flats, since that is what the player has to play. */
export function references(staff: 'treble' | 'bass', clef: Clef, key: KeyName): Note[] {
  // Both staves together share one middle C, drawn where the lessons write it.
  const names = clef === 'grand' && staff === 'bass' ? NOTES.bass.filter((n) => n !== 'C4') : NOTES[staff]
  return names.map((name) => {
    const alter = signature[key][note(name).letter] ?? 0
    return note(name[0] + (alter > 0 ? '#' : alter < 0 ? 'b' : '') + name[1])
  })
}
