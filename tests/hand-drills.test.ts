import { expect, test } from 'vitest'
import { recordMistakes, practiseRepeats } from '../src/progress.ts'
import { MASKED, checked, sample, type Step } from '../src/music/lessons.ts'
import { score } from '../src/music/score.ts'
import { timing } from '../src/music/pace.ts'
import { fullName } from '../src/music/theory.ts'
import type { KeyName } from '../src/music/signatures.ts'
import { all, follow } from './follow-cases.ts'
import { followedSteps } from './heard-cases.ts'
import { context, find, make, midis } from './made.ts'
import { play, render, rng } from './piano.ts'

const KEYS: KeyName[] = ['C', 'F', 'Am']
const SCALES = ['scale-together', 'scale-apart', 'scale-tenths']
const CHORDS = ['chords-fifths', 'chords-octaves']
const DRILLS = [...SCALES, ...CHORDS]
const inEveryKey = DRILLS.flatMap((id) => KEYS.map((key) => [id, key] as const))
const hand = (s: Step, staff: 'bass' | 'treble') => s.notes.filter((_, i) => s.staves![i] === staff)
const names = (steps: Step[], staff: 'bass' | 'treble') => steps.map((s) => hand(s, staff).map(fullName).join('-')).join(' ')

test('scales go up and back in each key, with the usual relation between the hands', () => {
  const up = (id: string, key: KeyName) => { const steps = make(id, 1, { key }).steps.slice(0, 8); return [names(steps, 'bass'), names(steps, 'treble')] }
  expect(up('scale-together', 'F')).toEqual(['F3 G3 A3 B♭3 C4 D4 E4 F4', 'F4 G4 A4 B♭4 C5 D5 E5 F5'])
  expect(up('scale-together', 'Am')).toEqual(['A2 B2 C3 D3 E3 F3 G3 A3', 'A3 B3 C4 D4 E4 F4 G4 A4'])
  expect(up('scale-apart', 'C')).toEqual(['C4 B3 A3 G3 F3 E3 D3 C3', 'C4 D4 E4 F4 G4 A4 B4 C5'])
  expect(up('scale-tenths', 'C')).toEqual(['C3 D3 E3 F3 G3 A3 B3 C4', 'E4 F4 G4 A4 B4 C5 D5 E5'])
  expect(up('scale-tenths', 'F')).toEqual(['F2 G2 A2 B♭2 C3 D3 E3 F3', 'A3 B♭3 C4 D4 E4 F4 G4 A4'])
  for (const id of SCALES) for (const key of KEYS) {
    const line = make(id, 1, { key }).steps.map(midis)
    expect(line).toHaveLength(15)
    expect(line).toEqual([...line].reverse())
  }
})
test('scales keep the usual fingers in both hands', () => {
  const fingers = (id: string, key: KeyName) => [0, 1].map((h) => make(id, 1, { key }).steps.slice(0, 8).map((s) => s.fingers![h]).join(''))
  expect(fingers('scale-together', 'C')).toEqual(['54321321', '12312345'])
  expect(fingers('scale-apart', 'Am')).toEqual(['12312345', '12312345'])
  expect(fingers('scale-apart', 'F')).toEqual(['12312345', '12341234'])
  expect(fingers('scale-tenths', 'C')).toEqual(['54321321', '31234123'])
  expect(fingers('scale-tenths', 'F')).toEqual(['54321321', '34123123'])
})
test('chords are I, IV and V over their own root', () => {
  const heard = (id: string, key: KeyName) => new Set(make(id, 1, { key }).steps.map((s) => `${s.label}: ${hand(s, 'bass').map(fullName).join(' ')} | ${hand(s, 'treble').map(fullName).join(' ')}`))
  expect(heard('chords-fifths', 'C')).toEqual(new Set(['C: C3 G3 | E4 G4 C5', 'F: F3 C4 | A4 C5 F5', 'G: G3 D4 | B4 D5 G5']))
  expect(heard('chords-octaves', 'F')).toEqual(new Set(['F: F2 F3 | A3 C4 F4', 'B♭: B♭2 B♭3 | D4 F4 B♭4', 'C: C3 C4 | E4 G4 C5']))
  expect(heard('chords-octaves', 'Am')).toEqual(new Set(['Am: A2 A3 | C4 E4 A4', 'Dm: D3 D4 | F4 A4 D5', 'E: E3 E4 | G♯4 B4 E5']))
})
test('the root and third of every chord are checked, and nothing that would be guessed', () => {
  for (const [id, key] of inEveryKey) for (const s of make(id, 2, { key }).steps) {
    const sure = checked(s).map((n) => n.midi)
    for (const a of sure) for (const b of sure) expect(MASKED.has(a - b)).toBe(false)
    if (CHORDS.includes(id)) expect(sure).toEqual(expect.arrayContaining([s.notes[0].midi, s.notes[2].midi]))
  }
  const unsure = (id: string) => make(id, 1, { key: 'C' }).steps.filter((s) => s.unchecked).length
  expect([unsure('scale-together'), unsure('scale-apart'), unsure('scale-tenths')]).toEqual([15, 1, 0])
})
test('other keys are never used, whatever is chosen for sight reading', () => {
  for (const id of DRILLS) {
    const made = (key?: KeyName) => new Set(Array.from({ length: 40 }, (_, i) => make(id, i + 1, { key }).key))
    expect(made('Eb')).toEqual(new Set(KEYS))
    expect(made()).toEqual(new Set(KEYS))
    expect(made('F')).toEqual(new Set(['F']))
    expect(sample(find(id), { low: 48, high: 84 })).not.toBeNull()
  }
})
test('each hand stays on its own staff when the lesson scrolls', () => {
  const { steps } = make('scale-together', 1, { key: 'F' })
  const bass = score('grand', steps, timing(steps, 'even', 4, rng(1))).filter((w) => w.staff === 'bass' && w.step !== undefined)
  expect(bass.map((w) => w.notes.map(fullName).join())).toEqual(steps.map((s) => fullName(s.notes[0])))
})
test('practising mistakes keeps the staves and what is not checked, in every key', () => {
  for (const [id, key] of inEveryKey) {
    const step = make(id, 3, { key }).steps[1]
    const lesson = find(id)
    const miss = { step, clean: false, skipped: false, helped: false, wrong: [], ms: 1000 }
    const mistakes = recordMistakes(recordMistakes({}, lesson, [miss, miss]), lesson, [miss])
    const again = practiseRepeats(lesson, mistakes, context(4))!.steps.filter((s) => midis(s).join() === midis(step).join())
    expect(again.length, `${id} ${key}`).toBeGreaterThan(0)
    for (const s of again) {
      expect(s.staves).toEqual(step.staves)
      expect(checked(s).map(fullName)).toEqual(checked(step).map(fullName))
      // The same notes can be in two of the keys, with other fingers.
      expect(s.fingers).toHaveLength(step.notes.length)
    }
  }
})

test.each(inEveryKey)('%s in %s is heard from start to finish', (id, key) => {
  followedSteps(make(id, 3, { key, length: 14 }).steps)
})
test.each(inEveryKey)('%s in %s is heard at the fastest tempo', (id, key) => {
  const steps = make(id, 4, { key, length: 14 }).steps.slice(0, 9)
  const { heard, missed } = follow(steps, 120)
  expect(missed).toEqual([])
  expect(heard.sort((a, b) => a - b)).toEqual(all(steps))
})
test('a chord with the wrong third is not accepted, though only two of its notes are checked', () => {
  for (const id of CHORDS) {
    const step = make(id, 1, { key: 'C' }).steps[0]
    const strikes = midis(step).map((midi, i) => ({ at: 0.4, midi: i === 2 ? midi - 1 : midi }))
    expect(play([checked(step).map((n) => n.midi)], render(strikes, 1.8), undefined, () => step.unchecked!.map((n) => n.midi)).step, id).toBe(0)
  }
})
