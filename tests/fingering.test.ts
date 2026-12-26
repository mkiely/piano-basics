import { expect, test } from 'vitest'
import { chordFingers, scaleFingers } from '../src/music/fingering.ts'
import { lessons } from '../src/music/lessons.ts'
import { chord, fullName, isBlack, note, scale } from '../src/music/theory.ts'
import { practiseRepeats } from '../src/progress.ts'
import { rng } from './piano.ts'

const WITHOUT = ['sight-octave-left', 'sight-grand', 'sight-together', 'sight-five', 'sight-five-left', 'steps-skips-right', 'steps-skips-left', 'intervals-left', 'sight-octave', 'first-notes', 'treble', 'first-bass', 'bass', 'grand', 'ledger', 'accidentals', 'seconds-thirds', 'fourths-fifths', 'intervals', 'together', ...lessons.filter((l) => l.away).map((l) => l.id)]
const ctx = (seed: number, length = 20) => ({ random: rng(seed), length, weight: () => 0, range: { low: 21, high: 108 } })
const make = (id: string, seed = 1) => lessons.find((l) => l.id === id)!.generate(ctx(seed))!.steps

test('lessons give a finger for every note, or none at all', () => {
  for (const { id } of lessons)
    for (let seed = 1; seed <= 30; seed++)
      for (const s of make(id, seed)) {
        if (WITHOUT.includes(id)) expect(s.fingers, id).toBeUndefined()
        else {
          expect(s.fingers, id).toHaveLength(s.notes.length)
          expect(s.fingers!.every((f) => f >= 1 && f <= 5), id).toBe(true)
        }
      }
})
test('within a hand, fingers go up with the notes on the right and down on the left', () => {
  for (const { id, clef } of lessons.filter((l) => !WITHOUT.includes(l.id) && l.clef !== 'grand'))
    for (const s of make(id, 3)) expect([...s.fingers!].sort((a, b) => (clef === 'bass' ? b - a : a - b))).toEqual(s.fingers)
})
test('scales use the published fingers', () => {
  const played = (id: string) => make(id).map((s) => s.fingers![0]).join('')
  expect(played('c-major')).toBe('123123454321321')
  expect(played('c-major-left')).toBe('543213212312345')
  expect(played('f-major')).toBe('123412343214321')
  for (const id of ['g-major', 'd-major', 'a-natural-minor', 'a-minor', 'e-minor', 'd-minor']) expect(played(id)).toBe(played('c-major'))
  for (const id of ['g-major-left', 'f-major-left', 'd-major-left']) expect(played(id)).toBe(played('c-major-left'))
  expect(scaleFingers(note('Bb3'), 'right')).toBeUndefined()
  expect(scaleFingers(note('B3'), 'left')).toBeUndefined()
})
test('the thumb stays off the black keys in every scale', () => {
  for (const tonic of ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4'])
    for (const kind of ['major', 'naturalMinor', 'harmonicMinor'] as const)
      for (const hand of ['left', 'right'] as const)
        scaleFingers(note(tonic), hand)?.forEach((f, i) => { if (f === 1) expect(isBlack(scale(note(tonic), kind)[i].midi), `${tonic} ${kind} ${hand}`).toBe(false) })
})
test('chords use the usual fingers for their inversion', () => {
  const fingers = (inversion: number, hand: 'left' | 'right') => chordFingers(chord(note('C4'), 'minor', inversion).notes, hand)!.join('')
  expect([0, 1, 2].map((i) => fingers(i, 'right'))).toEqual(['135', '125', '135'])
  expect([0, 1, 2].map((i) => fingers(i, 'left'))).toEqual(['531', '531', '521'])
  expect(chordFingers(chord(note('G4'), 'dom7').notes, 'right')).toEqual([1, 2, 3, 5])
  expect(chordFingers(chord(note('G4'), 'dom7', 1).notes, 'right')).toBeUndefined()
  expect(chordFingers([note('C4'), note('E4')], 'right')).toBeUndefined()
})
test('hands over five keys keep one finger for each key', () => {
  for (const id of ['five-finger', 'five-finger-left', 'echo', 'alternating', 'holding'])
    for (const s of make(id, 5))
      s.notes.forEach((n, i) => expect(s.fingers![i], fullName(n)).toBe(n.midi < 60 ? [48, 50, 52, 53, 55].reverse().indexOf(n.midi) + 1 : [60, 62, 64, 65, 67].indexOf(n.midi) + 1))
  for (const s of make('contrary', 5)) expect(s.fingers![0]).toBe(s.fingers![1])
})
test('practising repeated mistakes keeps the fingers', () => {
  const lesson = lessons.find((l) => l.id === 'c-major')!
  const mistakes = { 'treble:E4': { missed: 4, runs: 2, streak: 0, lessons: ['c-major'], played: {} } }
  for (const s of practiseRepeats(lesson, mistakes, ctx(2))!.steps) expect(s.fingers, fullName(s.notes[0])).toHaveLength(1)
})
