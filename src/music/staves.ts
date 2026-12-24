/** The notes drawn on the theory page about the staff. */
import { allReferences, CHOICES, USUAL, type StaffName } from './references.ts'
import { note, type Note } from './theory.ts'

export interface StaffExample { staff: StaffName; caption: string; notes: Note[] }

/** Upwards from one note to another. A step of 2 stays on lines, or in spaces. */
function run(staff: StaffName, from: string, to: string, step = 1): Note[] {
  const names = CHOICES[staff]
  return names.slice(names.indexOf(from), names.indexOf(to) + 1).filter((_, i) => i % step === 0).map(note)
}

export const LINES_AND_SPACES: StaffExample[] = [
  { staff: 'treble', caption: 'Treble lines', notes: run('treble', 'E4', 'F5', 2) },
  { staff: 'treble', caption: 'Treble spaces', notes: run('treble', 'F4', 'E5', 2) },
  { staff: 'bass', caption: 'Bass lines', notes: run('bass', 'G2', 'A3', 2) },
  { staff: 'bass', caption: 'Bass spaces', notes: run('bass', 'A2', 'G3', 2) },
]
/** From each staff to middle C, then outwards as far as the lessons go. */
export const LEDGER: StaffExample[] = [
  { staff: 'treble', caption: 'Up from middle C', notes: run('treble', 'C4', 'E4') },
  { staff: 'bass', caption: 'Up to middle C', notes: run('bass', 'A3', 'C4') },
  { staff: 'treble', caption: 'Above the treble', notes: run('treble', 'A5', 'C6') },
  { staff: 'bass', caption: 'Below the bass', notes: run('bass', 'C2', 'E2') },
]
/** The labels that lessons usually show on both staves, lowest first. */
export const LANDMARKS = allReferences('grand', 'C', USUAL).sort((a, b) => a.midi - b.midi)
