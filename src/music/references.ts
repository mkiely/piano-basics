import type { Clef, Step } from './lessons.ts'
import type { Repeat } from '../progress.ts'
import { signature, type KeyName } from './signatures.ts'
import { fullName, note, position, type Note } from './theory.ts'

export type StaffName = 'treble' | 'bass'
export const STAVES = ['treble', 'bass'] as const

/** Natural notes such as "C4", lowest first, for each staff. The key signature adds the sharp or flat. */
export type References = Record<StaffName, string[]>

/**
 * Notes labelled on the staff so the others can be counted from them. The two staves mirror each other around middle C:
 * the line each clef marks, the C in the staff, and the first note past it on each side. From the bottom of the bass
 * staff to the top of the treble, nothing is more than two steps from one.
 */
export const USUAL: References = { treble: ['C4', 'G4', 'C5', 'G5'], bass: ['F2', 'C3', 'F3', 'C4'] }

/** More would be an answer key. */
export const MOST = 4
/** Fewer steps apart than this, two labels would overlap. */
const APART = 3
/** A label further away than this is no help in counting. */
const REACH = 3

const at = (name: string) => position(note(name))
/** The notes that can be labelled, from the lowest that lessons ask for to the highest. */
export const CHOICES: References = { treble: naturals('B3', 'C6'), bass: naturals('C2', 'D4') }
function naturals(from: string, to: string) {
  const start = at(from)
  return Array.from({ length: at(to) - start + 1 }, (_, i) => 'CDEFGAB'[(start + i) % 7] + Math.floor((start + i) / 7))
}

export const isReferences = (v: unknown): v is References =>
  typeof v === 'object' && v !== null && STAVES.every((staff) => {
    const names: unknown = (v as Record<string, unknown>)[staff]
    return Array.isArray(names) && names.length <= MOST && names.every((n, i) => CHOICES[staff].includes(n) && (!i || at(n) - at(names[i - 1]) >= APART))
  })
/** Ready-made choices to start from, the most labels first. */
export const SETS: { name: string; labels: References }[] = [
  { name: 'Usual', labels: USUAL },
  { name: 'Only C', labels: { treble: ['C4', 'C5', 'C6'], bass: ['C2', 'C3', 'C4'] } },
  { name: 'Clef lines', labels: { treble: ['G4'], bass: ['F3'] } },
]
export const isSame = (a: References, b: References) => STAVES.every((s) => a[s].join() === b[s].join())

/** Add a label, in place of any it would overlap. Null when the staff has no room for another. */
export function addLabel(names: string[], name: string): { names: string[]; replaced: string[] } | null {
  const replaced = names.filter((n) => Math.abs(at(n) - at(name)) < APART)
  const kept = names.filter((n) => !replaced.includes(n))
  if (kept.length >= MOST) return null
  return { names: [...kept, name].sort((a, b) => at(a) - at(b)), replaced }
}

/** The labelled notes of one staff, with the key's sharps and flats, since that is what the player has to play. */
export function references(staff: StaffName, clef: Clef, key: KeyName, chosen: References = USUAL): Note[] {
  return drawn(staff, clef, chosen).map((name) => {
    const alter = signature[key][note(name).letter] ?? 0
    return note(name[0] + (alter > 0 ? '#' : alter < 0 ? 'b' : '') + name[1])
  })
}
/** With both staves, the lessons write middle C and up on the treble staff and the rest on the bass, so labels go there too. */
function drawn(staff: StaffName, clef: Clef, chosen: References): string[] {
  if (clef !== 'grand') return chosen[staff]
  const middle = at('C4')
  if (staff === 'bass') return chosen.bass.filter((n) => at(n) < middle)
  const names = chosen.treble.filter((n) => at(n) >= middle)
  const shared = chosen.bass.includes('C4') && names.every((n) => at(n) - middle >= APART)
  return shared ? ['C4', ...names] : names
}
/** Every label a lesson shows. */
export const allReferences = (clef: Clef, key: KeyName, chosen: References) =>
  STAVES.filter((s) => clef === 'grand' || clef === s).flatMap((s) => references(s, clef, key, chosen))

/** Every note to be read has a label on its own line or space, so a right answer doesn't prove it was read. */
export function givenAway({ notes, hold }: Step, labels: Note[]): boolean {
  const reading = notes.filter((n) => !hold?.includes(n))
  return reading.length > 0 && reading.every((n) => labels.some((l) => position(l) === position(n)))
}

export interface Suggestion {
  /** The note that keeps being missed. */
  missed: string
  /** The label to count to it from. */
  from: string
  /** Labels that would go to make room. */
  replaced: string[]
  chosen: References
}
/**
 * A label that would help with the most frequent mistake that has none near it, or null. A new label is never on a note that is often missed:
 * that would give the answer away, and the player would copy the letter instead of learning the note.
 */
export function suggestReference(repeats: Repeat[], showing: boolean, chosen: References): Suggestion | null {
  const trouble = new Set(repeats.map((r) => r.key))
  for (const { key, step } of repeats) {
    const staff = STAVES.find((s) => key.startsWith(`${s}:`))
    // Chords don't say which of their notes was misread.
    if (!staff || step.notes.length !== 1) continue
    const place = position(step.notes[0])
    const away = (name: string) => Math.abs(at(name) - place)
    const helps = (name: string) => away(name) >= 1 && away(name) <= REACH
    const nearest = (names: string[]) => names.filter(helps).sort((a, b) => away(a) - away(b))[0] as string | undefined
    const missed = fullName(step.notes[0])
    const already = nearest(chosen[staff])
    if (already) {
      if (showing) continue
      return { missed, from: already, replaced: [], chosen }
    }
    const from = nearest(CHOICES[staff].filter((n) => 'CFG'.includes(n[0]) && !trouble.has(`${staff}:${n}`)))
    if (!from) continue
    // On a full staff, the label furthest from the trouble goes.
    const furthest = [...chosen[staff]].sort((a, b) => away(b) - away(a))[0]
    const added = addLabel(chosen[staff], from)
    const { names, replaced } = added ?? { ...addLabel(chosen[staff].filter((n) => n !== furthest), from)!, replaced: [furthest] }
    return { missed, from, replaced, chosen: { ...chosen, [staff]: names } }
  }
  return null
}
