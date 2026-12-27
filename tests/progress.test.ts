import { describe, expect, test } from 'vitest'
import { lessons, type Step } from '../src/music/lessons.ts'
import { chord, note } from '../src/music/theory.ts'
import {
  accuracyTrend, describeRepeat, describeTrends, howFar, inTime, missed, mistakeKey, practiseRepeats, recordMistakes, recordStreaks, repeated, slowest, smooth, speedTrend,
  MOST_STREAK, StepClock, summarize, typicalLate, type Mistakes, type Outcome, type Run, type Streaks,
} from '../src/progress.ts'
import { timeTicks } from '../src/ui/Progress.tsx'
import { context } from './made.ts'

const step = (...names: string[]): Step => ({ notes: names.map(note) })
const right = (s: Step, change: Partial<Outcome> = {}): Outcome => ({ step: s, clean: true, ms: 1000, wrong: [], helped: false, skipped: false, ...change })
const wrong = (s: Step, ...played: string[]) => right(s, { clean: false, wrong: played.map(note) })
const treble = { id: 'treble', clef: 'treble' } as const
const after = (...runs: Outcome[][]) => runs.reduce<Mistakes>((m, r) => recordMistakes(m, treble, r), {})

describe('timing a step', () => {
  test('starts with the second step and leaves out time spent not listening', () => {
    const clock = new StepClock()
    clock.run(1000)
    expect(clock.lap(9000, true)).toBeNull()
    clock.pause(10_000) // the notes are played aloud, or the page is hidden
    clock.run(60_000)
    expect(clock.lap(61_500, true)).toBe(2500)
    expect(clock.lap(62_000, true)).toBe(500)
  })
  test('has no time on either side of a skip', () => {
    const clock = new StepClock()
    clock.run(0)
    clock.lap(1000, true)
    expect(clock.lap(2000, false)).toBeNull()
    expect(clock.lap(3000, true)).toBeNull()
    expect(clock.lap(4000, true)).toBe(1000)
  })
  test('leaves out a walk away, which is paused for later than it happened', () => {
    const clock = new StepClock()
    clock.run(0)
    clock.lap(1000, true)
    clock.pause(16_000) // noticed at 61 s
    clock.run(600_000)
    expect(clock.lap(601_000, true)).toBe(16_000)
    clock.pause(600_500) // dated before the clock last started
    expect(clock.lap(700_000, true)).toBe(0)
  })
  test('starting or pausing twice changes nothing', () => {
    const clock = new StepClock()
    clock.run(0); clock.lap(0, true); clock.run(500); clock.pause(1000); clock.pause(5000)
    expect(clock.lap(9000, true)).toBe(1000)
  })
})

test.each([
  ['G4', 'E4', '2 steps too low'], ['G4', 'A4', '1 step too high'], ['G4', 'G5', 'an octave too high'], ['G4', 'G2', '2 octaves too low'],
  ['F#4', 'F4', 'missed the sharp'], ['Bb4', 'B4', 'missed the flat'], ['G4', 'G#4', 'a half step too high'], ['G4', 'F#4', 'a half step too low'],
  ['E4', 'F4', '1 step too high'], ['C4', 'D5', '8 steps too high'],
])('%s played as %s: %s', (expected, played, text) => expect(howFar(note(expected), note(played))).toBe(text))

test('sums up a run with the median, so one long pause does not spoil it', () => {
  const run = [right(step('C4'), { ms: null }), right(step('D4')), right(step('E4'), { ms: 1200 }), wrong(step('F4'), 'G4'), right(step('G4'), { ms: 90_000 })]
  expect(summarize(run, 7)).toEqual({ at: 7, steps: 5, clean: 4, ms: 1100 })
  expect(slowest(run)).toEqual([{ from: step('F4'), to: step('G4'), ms: 90_000 }])
  expect(slowest([...run, right(step('F4')), right(step('G4'), { ms: 80_000 })]).length).toBe(1)
  expect(summarize([right(step('C4'), { ms: null })], 7).ms).toBeNull()
})
describe('playing in time', () => {
  /** Single notes, the first without a time. */
  const at = (tempo: number, ...times: (number | null)[]) =>
    [null, ...times].map((ms, i) => right(step(['C4', 'D4', 'E4', 'F4', 'G4'][i % 5]), { ms, tempo }))
  test.each([40, 72, 120, 200])('quarter notes at the speed of quarter notes all count at %i', (tempo) => {
    const beat = 60_000 / tempo
    const run = at(tempo, beat, beat + 100, beat - 100, beat)
    expect(inTime(run)).toEqual({ kept: 4, of: 4, tempo })
    expect([slowest(run), typicalLate(run)]).toEqual([[], null])
  })
  test('late changes are listed, the latest first', () => {
    const run = at(60, 1000, 3000, 1200, 2000)
    expect(inTime(run)).toEqual({ kept: 2, of: 4, tempo: 60 })
    expect(slowest(run)).toEqual([{ from: step('D4'), to: step('E4'), ms: 3000, late: 2000 }, { from: step('F4'), to: step('G4'), ms: 2000, late: 1000 }])
    expect(typicalLate(run)).toBe(2500)
  })
  test('everything late is listed even when it is all equally slow', () => expect(slowest(at(120, 2000, 2000, 2000)).length).toBe(3))
  test('a chord is a whole note, but not when a melody goes on over it', () => {
    const c: Step = chord(note('C3'), 'major')
    const chords = [c, step('G4'), step('A4')].map((s, i) => right(s, { ms: i ? 3900 : null, tempo: 60 }))
    expect(inTime(chords)).toEqual({ kept: 1, of: 2, tempo: 60 })
    expect(inTime([right({ ...c, hold: c.notes }, { ms: null, tempo: 60 }), right(step('G4'), { ms: 3900, tempo: 60 })])).toMatchObject({ kept: 0, of: 1 })
  })
  test('misses and skips are not in time, and the step after a skip is left out', () => {
    const run = at(60, 900, 900, null, null, 900)
    run[2] = { ...run[2], clean: false }
    run[3] = { ...run[3], clean: false, skipped: true }
    expect(inTime(run)).toEqual({ kept: 2, of: 4, tempo: 60 })
  })
  test('needs a tempo, and is only saved for a run at one', () => {
    expect(inTime([right(step('C4')), right(step('D4'))])).toBeNull()
    const mixed = [...at(60, 1000), ...at(90, 600).slice(1)]
    expect(inTime(mixed)).toEqual({ kept: 2, of: 2, tempo: null })
    expect(summarize(mixed, 1).inTime).toBeUndefined()
    expect(summarize(at(60, 1000), 1).inTime).toEqual({ kept: 1, of: 1, tempo: 60 })
  })
})
test('says what was played instead, but not which note of a chord was misread', () => {
  const g: Step = chord(note('G3'), 'major', 1)
  expect(missed([wrong(step('G4'), 'E4', 'E4'), wrong(step('G4'), 'A4'), right(step('C4')), wrong(g, 'C4'), right(step('D4'), { clean: false, skipped: true }), right(step('E4'), { clean: false })])).toEqual([
    { name: 'G4', detail: 'played E4, 2 steps too low; played A4, 1 step too high' }, { name: 'G/B', detail: 'heard C4 too' },
    { name: 'D4', detail: 'skipped' }, { name: 'E4', detail: 'needed the keys' },
  ])
})

describe('repeated mistakes', () => {
  const miss = wrong(step('G4'), 'E4', 'E4')
  const texts = (m: Mistakes) => repeated(m).map(describeRepeat)
  test('are listed after 3 times over at least 2 runs', () => {
    expect(texts(after([miss, miss, miss, miss]))).toEqual([])
    expect(texts(after([miss], [miss]))).toEqual([])
    expect(texts(after([miss, miss], [miss]))).toEqual(['You often play E4 when the note is G4'])
  })
  test('name no other note when it is a different one each time', () => {
    expect(texts(after([miss], [wrong(step('G4'), 'A4')], [wrong(step('G4'), 'F4')]))).toEqual(['You often miss G4'])
  })
  test('go after 5 right in a row without help, counting again from the last miss', () => {
    const listed = after([miss, miss], [miss])
    const good = right(step('G4'))
    const four = recordMistakes(listed, treble, [good, good, good, good])
    expect(repeated(four).length).toBe(1)
    expect(repeated(recordMistakes(four, treble, [right(step('G4'), { helped: true })])).length).toBe(1)
    expect(recordMistakes(four, treble, [good])).toEqual({})
    expect(repeated(recordMistakes(recordMistakes(four, treble, [miss]), treble, [good, good, good, good])).length).toBe(1)
    expect(repeated(listed).length).toBe(1)
  })
  test('one missed again in the run that cleared it starts over', () => {
    const good = right(step('G4'))
    expect(after([miss, good, good, good, good, good, miss])).toMatchObject({ 'treble:G4': { missed: 1, runs: 1, streak: 0, played: { E4: { times: 1, runs: 1 } } } })
  })
  test('keep the staves apart, and chords by name', () => {
    expect(mistakeKey('bass', step('C4'))).not.toBe(mistakeKey('treble', step('C4')))
    expect(['B3', 'C4', 'F#4'].map((n) => mistakeKey('grand', step(n)))).toEqual(['bass:B3', 'treble:C4', 'treble:F#4'])
    const g = wrong(chord(note('G3'), 'major', 1), 'C4')
    expect(texts(after([g, g], [g]))).toEqual(['You often miss G/B (B3 D4 G4)'])
    expect(repeated(after([g, g], [g]), 'bass')).toEqual([])
  })
})

describe('streaks of runs in which a note was read right', () => {
  const record = (outcomes: Outcome[], old: Streaks = {}, counts = true) => recordStreaks(old, treble, outcomes, counts)
  const good = right(step('A4'))
  test('go up once a run, to a limit', () => {
    expect(record([good, good])).toEqual({ 'treble:A4': 1 })
    expect(record([good], { 'treble:A4': 2, 'treble:B4': 1 })).toEqual({ 'treble:A4': 3, 'treble:B4': 1 })
    expect(record([good], { 'treble:A4': MOST_STREAK })).toEqual({ 'treble:A4': MOST_STREAK })
  })
  test('start again after a miss anywhere in the run', () => {
    for (const miss of [wrong(step('A4'), 'B4'), right(step('A4'), { clean: false, helped: true })])
      for (const run of [[good, miss], [miss, good]]) expect(record(run, { 'treble:A4': 2 })).toEqual({ 'treble:A4': 0 })
  })
  test('ignore right answers with help, and chords', () => {
    const helped = right(step('A4'), { helped: true })
    expect(record([helped])).toEqual({})
    expect(record([helped], { 'treble:A4': 2 })).toEqual({ 'treble:A4': 2 })
    expect(record([right(step('A4', 'C5')), wrong(step('A4', 'C5'))], { 'treble:A4': 2 })).toEqual({ 'treble:A4': 2 })
  })
  test('only lose by runs that do not count', () => {
    expect(record([good, wrong(step('B4'))], { 'treble:A4': 2, 'treble:B4': 2 }, false)).toEqual({ 'treble:A4': 2, 'treble:B4': 0 })
  })
})

test.each(lessons.map((l) => [l.id, l] as const))('repeated mistakes in %s can be practised', (_, lesson) => {
  const range = { low: 21, high: 108 }
  for (let seed = 1; seed <= 5; seed++) {
    const ctx = context(seed, { length: 10, range })
    const { steps } = lesson.generate(ctx)!
    const bad = steps.slice(0, seed).map((s) => right(s, { clean: false }))
    const mistakes = recordMistakes(recordMistakes({}, lesson, [...bad, ...bad]), lesson, bad)
    const made = practiseRepeats(lesson, mistakes, ctx)!.steps
    const midis = made.map((s) => s.notes.map((n) => n.midi).join())
    for (const { step } of bad) expect(midis).toContain(step.notes.map((n) => n.midi).join())
    midis.forEach((m, i) => { if (i) expect(m).not.toBe(midis[i - 1]) })
    expect(made.length).toBeGreaterThanOrEqual(10)
    expect(practiseRepeats(lesson, {}, ctx)).toBeNull()
    expect(practiseRepeats(lesson, mistakes, { ...ctx, range: { low: 21, high: 22 } })).toBeNull()
  }
})

describe('trends', () => {
  const runs = (cleans: number[], times: (number | null)[]): Run[] => cleans.map((clean, i) => ({ at: i, steps: 20, clean, ms: times[i] }))
  test('say nothing until there are 6 runs', () => {
    expect(describeTrends(runs([1, 5, 10, 15, 20], [5000, 4000, 3000, 2000, 1000]))).toEqual({})
  })
  test('compare the first runs with the latest', () => {
    const better = runs([10, 11, 10, 18, 20, 19], [4000, 5000, 4100, 2000, 9000, 2100])
    expect(describeTrends(better)).toEqual({ accuracy: 'More accurate than your first runs', speed: 'Faster than your first runs' })
    expect(accuracyTrend(better)).toEqual({ direction: 'better', from: 50, to: 95 })
    expect(speedTrend([...better].reverse())!.direction).toBe('worse')
    expect(speedTrend(runs([1, 1, 1, 1, 1, 1], [3000, 3000, null, 2000, 2000, 2000]))).toBeNull()
    expect(describeTrends(runs(Array(8).fill(15), Array(8).fill(3000)))).toEqual({ accuracy: 'About as accurate as your first runs', speed: 'About as fast as your first runs' })
  })
  test('in time at a slower tempo is not called slower', () => {
    const at = (tempo: number, kept: number, ms: number): Run => ({ at: 0, steps: 20, clean: 20, ms, inTime: { kept, of: 20, tempo } })
    const fast = Array.from({ length: 6 }, () => at(120, 20, 500))
    expect(describeTrends([...fast, ...fast.map(() => at(60, 20, 1000))])).toEqual({ accuracy: 'About as accurate as your first runs', time: 'In time about as often as your first runs at 60', speed: undefined })
    expect(describeTrends([...fast, at(60, 4, 2000), at(60, 4, 2000), at(60, 4, 2000)]).time).toBeUndefined()
    expect(describeTrends([5, 5, 5, 8, 9, 9].map((kept) => at(60, kept, 2000)))).toMatchObject({ time: 'More often in time than your first runs at 60', speed: 'About as fast as your first runs' })
  })
  test('the line follows the typical value and keeps gaps', () => {
    expect(smooth([1, 9, 2, null, 3], 3)).toEqual([1, 5, 2, null, 2.5])
  })
  test('the time axis covers every run with a few round steps', () => {
    for (const most of [1, 900, 2100, 7999, 31_000, 200_000, 3_600_000]) {
      const ticks = timeTicks([most])
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(most)
      expect(ticks.length).toBeLessThanOrEqual(6)
    }
  })
})
