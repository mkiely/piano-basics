import type { Clef, Step } from '../music/lessons.ts'
import type { KeyName } from '../music/signatures.ts'
import { fullName, note, type Note } from '../music/theory.ts'
import { Staff } from './Staff.tsx'
import { staffLayout } from './staff-layout.ts'

interface Props { clef: Clef; music?: KeyName; steps: Step[];
  /** In staff units. CSS decides how large a unit is. */
  width: number
  /** Names above the notes. `labels` shows each step's own label instead. */
  names?: boolean; labels?: boolean
  /** Draw each note as a tag with its letter. */
  tags?: boolean
  /** Leave the staff empty, with the same space as with the notes. */
  empty?: boolean
  /** Says in words what is drawn. */
  label: string }

/** A short piece of music for reading and printing. Drawn `width` staff units wide, then scaled by CSS, so it prints the same whatever the screen. */
export function Music({ clef, music = 'C', steps, width, names, labels, tags, empty, label }: Props) {
  const layout = staffLayout(clef, steps, !!(names || labels))
  return (
    <div className="named-notes" style={{ width: `calc(${width} * var(--unit))`, aspectRatio: `${width} / ${layout.height}` }}>
      <Staff clef={clef} music={music} steps={empty ? NOTHING : steps} names={names} labels={labels} tags={tags} layout={layout} width={width} label={label} />
    </div>
  )
}
const NOTHING: Step[] = [{ notes: [] }]

/** Single notes with their names above. */
export const NamedNotes = ({ clef, notes, width }: { clef: Clef; notes: Note[]; width: number }) => (
  <Music clef={clef} steps={notes.map((n) => ({ notes: [n] }))} names width={width}
    label={`${clef === 'grand' ? 'Both staves' : `The ${clef} staff`}, left to right: ${notes.map(fullName).join(', ')}`} />
)

/** Chords or notes written as "C4 E4 G4", each with a label above. */
export const Labelled = ({ clef, music, items, width }: { clef: Clef; music?: KeyName; items: [notes: string, label: string][]; width: number }) => (
  <Music clef={clef} music={music} steps={items.map(([names, label]) => ({ notes: names.split(' ').map(note), label }))} labels width={width}
    label={`The ${clef} staff, left to right: ${items.map(([names, label]) => `${label}, ${names}`).join('; ')}`} />
)
