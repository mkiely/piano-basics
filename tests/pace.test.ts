import { expect, test } from 'vitest'
import { lessons } from '../src/music/lessons.ts'
import { countInFor, fastest, onlyChords, placeInBar, startsHold, stepAt, timing, type Rhythm } from '../src/music/pace.ts'
import { lengthFor, score } from '../src/music/score.ts'
import { exercise } from './follow-cases.ts'
import { rng } from './piano.ts'

const BARS = [1, 2, 3, 4, 5, 6, 7, 8]
const RHYTHMS: Rhythm[] = ['even', 'halves', 'eighths']
const sum = (all: number[]) => all.reduce((a, b) => a + b, 0)

test('even notes are quarters, and halves in lessons made only of chords or pairs', () => {
  for (const id of ['major', 'together', 'contrary', 'intervals']) expect(new Set(timing(exercise(id), 'even', 4, rng(1)).beats), id).toEqual(new Set([2]))
  for (const id of ['first-notes', 'broken', 'chord-melody', 'holding']) expect(new Set(timing(exercise(id), 'even', 4, rng(1)).beats), id).toEqual(new Set([1]))
  expect(new Set(timing(exercise('major'), 'even', 3, rng(1)).beats)).toEqual(new Set([3]))
})

test('every lesson fills its bars exactly, in every rhythm and time', () => {
  for (const { id, clef } of lessons) for (const rhythm of RHYTHMS) for (const beatsPerBar of BARS) {
    const steps = exercise(id, 20)
    const time = timing(steps, rhythm, beatsPerBar, rng(beatsPerBar))
    const name = `${id}, ${rhythm}, ${beatsPerBar}`
    expect(time.beats.length, name).toBe(steps.length)
    const written = score(clef, steps, time)
    for (const staff of new Set(written.map((w) => w.staff))) {
      let at = 0
      for (const w of written.filter((o) => o.staff === staff)) {
        expect(w.at, name).toBe(at)
        expect(Math.floor(w.at / time.bar), `${name} crosses a bar line`).toBe(Math.ceil((w.at + w.beats) / time.bar) - 1)
        if (!w.empty) lengthFor(w.beats)
        at += w.beats
      }
      expect(at, name).toBe(time.total)
    }
    const struck = written.filter((w) => w.step !== undefined && !w.tied).reduce((n, w) => n + w.notes.length, 0)
    expect(struck, name).toBe(sum(steps.map((s) => s.notes.length)))
  }
})

test('chords get at least two beats, and held notes at least one before the next', () => {
  for (const id of ['major', 'together', 'chord-melody', 'holding']) for (const beatsPerBar of BARS) {
    const steps = exercise(id, 20)
    const { beats } = timing(steps, 'eighths', beatsPerBar, rng(3))
    steps.forEach((s, i) => { if (onlyChords(steps) || startsHold(s)) expect(beats[i]).toBeGreaterThanOrEqual(onlyChords(steps) ? 2 : 1) })
  }
})

test('the mixed rhythms do mix, with eighths only when asked for', () => {
  const lengths = (rhythm: Rhythm) => new Set(timing(exercise('treble', 40), rhythm, 4, rng(2)).beats)
  expect(lengths('halves')).toContain(1)
  expect(lengths('halves')).toContain(2)
  expect(lengths('halves')).not.toContain(0.5)
  expect(lengths('eighths')).toContain(0.5)
})

test('a note held past a bar line is tied to its second half', () => {
  const steps = exercise('holding')
  const held = score('grand', steps, timing(steps, 'even', 3, rng(1))).filter((w) => w.step === 0 && w.staff === 'bass')
  expect(held.map(({ at, beats, tied }) => [at, beats, !!tied])).toEqual([[0, 3, false], [3, 3, true]])
})

test('eighth notes have a lower top tempo, except where there are none', () => {
  expect(fastest('eighths', exercise('treble'))).toBe(80)
  expect(fastest('eighths', exercise('major'))).toBe(120)
  expect(fastest('halves', exercise('treble'))).toBe(120)
})
test('the step shown is the nearest one', () => {
  expect([-3, 0, 0.9, 1.1, 2.2, 2.3, 9].map((b) => stepAt([0, 2, 2.5], b))).toEqual([0, 0, 0, 1, 1, 2, 2])
})
test('the count-in is whole bars of at least three beats', () => {
  expect([1, 2, 3, 4, 8].map(countInFor)).toEqual([3, 4, 3, 4, 8])
})
test('beats before the music count up to its first bar', () => {
  expect([-4, -3, -2, -1, 0, 1, 4].map((b) => placeInBar(b, 4))).toEqual([0, 1, 2, 3, 0, 1, 0])
})
