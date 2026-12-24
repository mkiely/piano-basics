import { expect, test } from 'vitest'
import { defaults, readData } from '../src/data.ts'
import type { Clef, Step } from '../src/music/lessons.ts'
import { addLabel, allReferences, CHOICES, givenAway, isReferences, isSame, references, SETS, STAVES, suggestReference, suggestRemoval, USUAL } from '../src/music/references.ts'
import { fullName, note, position } from '../src/music/theory.ts'
import { recordMistakes, repeated, type Mistakes, type Outcome, type Streaks } from '../src/progress.ts'
import { ledgerLines, staffLayout } from '../src/ui/staff-layout.ts'

const names = (...args: Parameters<typeof references>) => references(...args).map(fullName)

test('no note within a staff is more than two steps from a reference', () => {
  for (const [staff, low, high] of [['treble', 'C4', 'A5'], ['bass', 'E2', 'C4']] as const) {
    const at = references(staff, staff, 'C').map(position)
    for (let p = position(note(low)); p <= position(note(high)); p++)
      expect(Math.min(...at.map((r) => Math.abs(r - p))), `${staff} ${p}`).toBeLessThanOrEqual(2)
  }
})
test('both staves together label middle C once', () => {
  expect([...names('bass', 'grand', 'C'), ...names('treble', 'grand', 'C')]).toEqual(['F2', 'C3', 'F3', 'C4', 'G4', 'C5', 'G5'])
  expect(names('bass', 'bass', 'C')).toContain('C4')
})
test('labels follow the key signature', () => {
  expect(names('bass', 'bass', 'G')).toEqual(['F♯2', 'C3', 'F♯3', 'C4'])
  expect(names('treble', 'treble', 'D')).toEqual(['C♯4', 'G4', 'C♯5', 'G5'])
})

test('chosen labels go where the lessons write them', () => {
  const chosen = { treble: ['B3', 'F4'], bass: ['C2', 'C4'] }
  expect(names('treble', 'treble', 'C', chosen)).toEqual(['B3', 'F4'])
  // With both staves, B3 is written on the bass staff, and the bass's middle C on the treble.
  expect(allReferences('grand', 'G', chosen).map(fullName)).toEqual(['C4', 'F♯4', 'C2'])
  // Middle C would overlap this one.
  expect(names('treble', 'grand', 'C', { treble: ['E4'], bass: ['C4'] })).toEqual(['E4'])
})
test('a new label replaces those it would overlap, up to four on a staff', () => {
  expect(addLabel(['C4', 'G4'], 'E4')).toEqual({ names: ['E4'], replaced: ['C4', 'G4'] })
  expect(addLabel(['C4', 'G4'], 'C5')).toEqual({ names: ['C4', 'G4', 'C5'], replaced: [] })
  expect(addLabel(USUAL.treble, 'C6')).toBeNull()
  expect(addLabel(USUAL.treble, 'A5')).toEqual({ names: ['C4', 'G4', 'C5', 'A5'], replaced: ['G5'] })
})
test('saved labels are checked, and older data gets the usual ones', () => {
  expect(isReferences(USUAL)).toBe(true)
  expect(isReferences({ treble: [], bass: [] })).toBe(true)
  for (const bad of [null, [], { treble: ['C4'] }, { treble: ['C#4'], bass: [] }, { treble: ['C2'], bass: [] }, { treble: ['C4', 'D4'], bass: [] }, { treble: ['G4', 'C4'], bass: [] }, { treble: 'C4', bass: [] }])
    expect(isReferences(bad), JSON.stringify(bad)).toBe(false)
  expect(readData({ version: 5, showReferences: true })).toMatchObject({ damaged: false, data: { references: USUAL } })
  expect(readData({ version: 5, references: { treble: ['Z9'], bass: [] } })).toMatchObject({ damaged: true, data: { references: defaults.references } })
})

const step = (...n: string[]): Step => ({ notes: n.map(note) })
test('a label on the note itself gives it away', () => {
  const labels = allReferences('treble', 'G', USUAL)
  expect(givenAway(step('C4'), labels)).toBe(true)
  expect(givenAway(step('D4'), labels)).toBe(false)
  // The line is named, whatever the accidental. An octave away is another line.
  expect(givenAway(step('G#4'), labels)).toBe(true)
  expect(givenAway(step('C6'), labels)).toBe(false)
  // A chord still has to be read unless all of it is labelled.
  expect(givenAway(step('C4', 'E4', 'G4'), labels)).toBe(false)
  const [held, moving] = [note('C4'), note('E4')]
  expect(givenAway({ notes: [held, moving], hold: [held] }, labels)).toBe(false)
  expect(givenAway({ notes: [held, moving], hold: [moving] }, labels)).toBe(true)
  expect(givenAway(step('C4'), [])).toBe(false)
})

const missedOften = (clef: Clef, ...missed: string[][]) => {
  const run = missed.map((n): Outcome => ({ step: step(...n), clean: false, ms: null, wrong: [], helped: false, skipped: false }))
  const lesson = { id: clef, clef }
  return repeated([0, 1, 2].reduce<Mistakes>((m) => recordMistakes(m, lesson, run), {}))
}
test('suggests a label near a missed note, never on it', () => {
  const none = { treble: [], bass: [] }
  expect(suggestReference(missedOften('bass', ['B3']), true, none)).toMatchObject({ missed: 'B3', from: 'C4', replaced: [], chosen: { treble: [], bass: ['C4'] } })
  for (const staff of STAVES)
    for (const name of CHOICES[staff]) {
      const s = suggestReference(missedOften(staff, [name]), true, none)!
      const away = Math.abs(position(note(s.from)) - position(note(name)))
      expect(away, `${name} from ${s.from}`).toBeGreaterThanOrEqual(1)
      expect(away, `${name} from ${s.from}`).toBeLessThanOrEqual(3)
      expect(isReferences(s.chosen)).toBe(true)
    }
})
test('with a label already near, suggests only turning them on', () => {
  expect(suggestReference(missedOften('treble', ['A4']), true, USUAL)).toBeNull()
  const off = suggestReference(missedOften('treble', ['A4']), false, USUAL)!
  expect(off).toMatchObject({ from: 'G4' })
  expect(off.chosen).toBe(USUAL)
})
test('ready-made sets are choices the picker accepts, and all different', () => {
  for (const { name, labels } of SETS) expect(isReferences(labels), name).toBe(true)
  expect(SETS.map((a) => SETS.filter((b) => isSame(a.labels, b.labels)).length)).toEqual(SETS.map(() => 1))
})
test('never labels another note that is often missed', () => {
  const none = { treble: [], bass: [] }
  expect(suggestReference(missedOften('treble', ['E4'], ['F4']), true, none)).toMatchObject({ missed: 'E4', from: 'C4' })
  expect(suggestReference(missedOften('treble', ['E4'], ['F4'], ['G4'], ['C4']), true, none)).toMatchObject({ missed: 'G4', from: 'C5' })
})
test('makes room for a suggestion', () => {
  expect(suggestReference(missedOften('bass', ['B3']), true, { treble: [], bass: ['B3'] })).toMatchObject({ from: 'C4', replaced: ['B3'], chosen: { bass: ['C4'] } })
  const full = { treble: ['B3', 'E4', 'A4', 'D5'], bass: [] }
  expect(suggestReference(missedOften('treble', ['B5']), true, full)).toMatchObject({ from: 'C6', replaced: ['B3'], chosen: { treble: ['E4', 'A4', 'D5', 'C6'] } })
})
test('chords are left out, since they do not say which note was misread', () => {
  expect(suggestReference(missedOften('treble', ['C4', 'E4']), false, USUAL)).toBeNull()
  expect(suggestReference(missedOften('grand', ['C3', 'E4'], ['B3']), true, { treble: [], bass: [] })).toMatchObject({ missed: 'B3', from: 'C4' })
})

const steady = (staff: string, names: string, runs = 3): Streaks => Object.fromEntries(names.split(' ').map((n) => [`${staff}:${n}`, runs]))
test('suggests removing a label once the notes around it are read well', () => {
  const streaks = steady('treble', 'E4 F4 A4')
  expect(suggestRemoval('treble', streaks, [], true, USUAL)).toEqual({ label: 'G4', staff: 'treble', change: { references: { ...USUAL, treble: ['C4', 'C5', 'G5'] } } })
  expect(suggestRemoval('treble', streaks, [], false, USUAL)).toBeNull()
  // It isn't shown in these.
  expect(suggestRemoval('bass', streaks, [], true, USUAL)).toBeNull()
  expect(suggestRemoval('grand', steady('treble', 'C4 D4 E4'), [], true, { treble: ['B3', 'G5'], bass: [] })).toBeNull()
})
test('a label stays without enough notes read well around it', () => {
  const chosen = { treble: ['G4'], bass: ['C3'] }
  const good = steady('treble', 'E4 F4 A4')
  const removal = (streaks: Streaks) => suggestRemoval('treble', streaks, [], true, chosen)
  expect(removal(good)).not.toBeNull()
  // Neither the label itself, the same line twice, a note too far away nor the other staff adds anything.
  for (const other of [steady('treble', 'G4'), steady('treble', 'F#4'), steady('treble', 'D5'), steady('bass', 'E4')])
    expect(removal({ ...steady('treble', 'F4 A4'), ...other })).toBeNull()
  expect(removal({ ...good, ...steady('treble', 'B4', 2) })).toBeNull()
  expect(removal({ ...good, ...steady('treble', 'F#4', 0) })).toBeNull()
  expect(removal({ ...good, ...steady('treble', 'D5', 0) })).not.toBeNull()
})
test('a label stays near a repeated mistake, so it is never asked back at once', () => {
  const chosen = { treble: ['G4'], bass: ['C3'] }
  const streaks = steady('treble', 'E4 F4 A4')
  for (const name of ['A4', 'G4', 'C5']) expect(suggestRemoval('treble', streaks, missedOften('treble', [name]), true, chosen), name).toBeNull()
  const far = missedOften('treble', ['C4'])
  const { change } = suggestRemoval('treble', streaks, far, true, { ...chosen, treble: ['D4', 'G4'] })!
  expect(change).toEqual({ references: { treble: ['D4'], bass: ['C3'] } })
  expect(suggestReference(far, true, { treble: ['D4'], bass: ['C3'] })).toBeNull()
})
test('middle C between both staves goes from both, once both are read well', () => {
  const [above, below] = [steady('treble', 'D4 E4 F4'), steady('bass', 'G3 A3 B3')]
  // The notes above it are also around G4.
  expect(suggestRemoval('grand', above, [], true, USUAL)).toMatchObject({ label: 'G4' })
  expect(suggestRemoval('grand', { ...above, ...below }, [], true, USUAL)).toEqual({
    label: 'C4', staff: null, change: { references: { treble: ['G4', 'C5', 'G5'], bass: ['F2', 'C3', 'F3'] } },
  })
  expect(suggestRemoval('grand', { ...above, ...below }, [], true, { treble: [], bass: ['F2', 'C4'] })).toMatchObject({ staff: null, change: { references: { treble: [], bass: ['F2'] } } })
})
test('removing the last label turns them off instead', () => {
  expect(suggestRemoval('treble', steady('treble', 'E4 F4 A4'), [], true, { treble: ['G4'], bass: [] })).toEqual({ label: 'G4', staff: 'treble', change: { showReferences: false } })
})

test('labels off the staff get ledger lines, and room', () => {
  const at = (n: string) => position(note(n))
  expect(ledgerLines('treble', at('C6'))).toEqual([at('A5'), at('C6')])
  expect(ledgerLines('treble', at('B3'))).toEqual([at('C4')])
  expect(ledgerLines('treble', at('D4'))).toEqual([])
  expect(ledgerLines('bass', at('C2'))).toEqual([at('E2'), at('C2')])
  const steps = [step('G4')]
  const plain = staffLayout('treble', steps, false)
  // The usual labels never change the size of the music.
  expect(staffLayout('treble', steps, false, allReferences('treble', 'C', USUAL))).toEqual(plain)
  expect(staffLayout('treble', steps, false, [note('C6')]).top).toBeGreaterThan(plain.top)
})
