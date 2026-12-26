import { expect, test } from 'vitest'
import { alsoSounding, checked, type Step } from '../src/music/lessons.ts'
import { prepare, type Piece } from '../src/music/piece.ts'
import { play, render, type Strike } from './piano.ts'

/** Shapes common in real piano music, which the lessons avoid. Each line is played in order, with every note struck. */
const LINES = {
  'left-hand octaves': ['C2 C3', 'F2 F3', 'G2 G3', 'A2 A3', 'E2 E3', 'D2 D3'],
  'right-hand octaves': ['C4 C5', 'E4 E5', 'G4 G5', 'A4 A5', 'B4 B5', 'C5 C6'],
  'octaves with a chord inside': ['C4 E4 G4 C5', 'F4 A4 C5 F5', 'G3 B3 D4 G4', 'A3 C4 E4 A4'],
  'both hands an octave apart': ['C3 C4', 'D3 D4', 'E3 E4', 'F3 F4', 'G3 G4'],
  'bass octave and chord': ['C2 C3 E4 G4', 'F2 F3 A4 C5', 'G2 G3 B4 D5'],
  'low open chords': ['C2 G2 C3 E3', 'F2 C3 F3 A3', 'G2 D3 G3 B3'],
  'low note and tune': ['C3 G4', 'F3 C5', 'G3 D5', 'C3 E5'],
}
const midis = (notes: { midi: number }[]) => notes.map((n) => n.midi)
/** Listens the way `Practice` does. */
const listen = (steps: Step[], strikes: Strike[], seconds: number, seed = 1) =>
  play(steps.map((s) => midis(checked(s))), render(strikes, seconds, { seed }), undefined, (i) => midis(alsoSounding(steps[i])), (i) => midis(steps[i].notes))
const FULL = { low: 21, high: 108 }
const stepsOf = (line: string[]) => {
  const piece: Piece = { title: '', bars: 1, firstBar: 1, keys: [{ bar: 0, key: 'C' }], found: {}, steps: line.map((s) => ({ bar: 0, notes: s.split(' ').map((name) => ({ name, staff: 'treble' })) })) }
  return prepare(piece, FULL).music!.exercise.steps
}
for (const [name, line] of Object.entries(LINES))
  test(`hears ${name}`, () => {
    const steps = stepsOf(line)
    for (const seed of [1, 2, 3]) {
      const strikes = steps.flatMap((s, i): Strike[] => s.notes.map((n, j) => ({ at: 0.4 + i * 0.9 + j * 0.012, midi: n.midi, gain: 0.7 + ((seed * (j + 2)) % 5) / 10, release: 0.4 + i * 0.9 + 0.8 })))
      const r = listen(steps, strikes, 0.6 + steps.length * 0.9, seed)
      expect(r, `seed ${seed}`).toMatchObject({ step: steps.length, wrong: [] })
    }
  })
// A middle note can be missed when the chord before still rings on its overtones, as A4 does on those of D3 in the third of these.
// Music that waits can still go on, because playing the chord again is enough.
const FULL_CHORDS = stepsOf(['C3 G3 E4 G4 C5', 'F3 C4 F4 A4 C5', 'G2 D3 B3 D4 G4', 'A2 E3 C4 E4 A4'])
const hit = (s: Step, at: number, up: number, seed: number): Strike[] => s.notes.map((n, j) => ({ at: at + j * 0.012, midi: n.midi, gain: 0.7 + ((seed * (j + 2)) % 5) / 10, release: up }))
test('hears full chords in both hands', () => {
  for (const step of FULL_CHORDS) for (const seed of [1, 2]) expect(listen([step], hit(step, 0.4, 1.4, seed), 1.6, seed)).toMatchObject({ step: 1, wrong: [] })
})
test('hears a full chord missed after another when it is played again', () => {
  const pair = FULL_CHORDS.slice(1, 3)
  for (const seed of [1, 2, 3, 4, 5])
    expect(listen(pair, [...hit(pair[0], 0.4, 1.2, seed), ...hit(pair[1], 1.3, 2.3, seed), ...hit(pair[1], 2.5, 3.5, seed)], 3.7, seed).step, `seed ${seed}`).toBe(2)
})
test('the lower note is needed: the upper one alone is not enough', () => {
  for (const line of ['C3 C4', 'G3 G4', 'C4 C5', 'E4 E5']) {
    const [step] = stepsOf([line])
    expect(listen([step], [{ at: 0.4, midi: step.notes[1].midi }], 1.8).step, line).toBe(0)
  }
})
test('hears a tune over octaves that are held down, also on their overtones', () => {
  const steps: Step[] = ['C3 C4', 'E4', 'G4', 'C5', 'G4', 'E4'].map((line, i) => ({ ...stepsOf([line])[0], ...(i && { hold: stepsOf(['C3 C4'])[0].notes }) }))
  for (const seed of [1, 2, 3]) {
    const strikes = steps.flatMap((s, i): Strike[] => s.notes.map((n) => ({ at: 0.4 + i * 0.7, midi: n.midi, release: i ? 0.4 + i * 0.7 + 0.6 : 9 })))
    expect(listen(steps, strikes, 5, seed), `seed ${seed}`).toMatchObject({ step: steps.length, wrong: [] })
  }
})
