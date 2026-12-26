import { expect, test } from 'vitest'
import { canScroll, lessons } from '../src/music/lessons.ts'
import { choicesFor, hintFor, isAnswer, nearest } from '../src/music/naming.ts'
import { SIGHT_KEYS } from '../src/music/signatures.ts'
import { fullName, note, pitchName } from '../src/music/theory.ts'
import { missed } from '../src/progress.ts'
import { rng } from './piano.ts'

const away = lessons.filter((l) => l.away)

test.each(away.map((l) => [l.id, l] as const))('%s asks for single notes that each have one button, spelled the same', (_, lesson) => {
  for (const key of SIGHT_KEYS) {
    const choices = choicesFor(key)
    expect(new Set(choices.map(pitchName)).size).toBe(12)
    for (let seed = 1; seed <= 10; seed++)
      for (const { notes } of lesson.generate({ random: rng(seed), length: 20, weight: () => 0, range: { low: 21, high: 108 }, key })!.steps) {
        expect(notes.length).toBe(1)
        expect(choices.filter((c) => isAnswer(c, notes[0])).map(pitchName)).toEqual([pitchName(notes[0])])
      }
  }
})
test('the size of the piano makes no difference, and nothing scrolls', () => {
  expect(away.length).toBe(3)
  const make = (range: { low: number; high: number }) => away.map((l) => l.generate({ random: rng(4), length: 20, weight: () => 0, range }))
  expect(make({ low: 60, high: 64 })).toEqual(make({ low: 21, high: 108 }))
  expect(away.some(canScroll)).toBe(false)
})
test('a wrong answer is placed in the octave nearest to the note', () => {
  const at = (choice: string, asked: string) => fullName(nearest(note(choice), note(asked)))
  expect([at('C4', 'B3'), at('B4', 'C4'), at('F4', 'F#5'), at('Bb4', 'C3'), at('G4', 'G2')]).toEqual(['C4', 'B3', 'F5', 'B♭2', 'G2'])
})
test('hints point the way without giving the answer', () => {
  const hint = (asked: string, choice: string) => hintFor(note(asked), nearest(note(choice), note(asked)))
  expect(hint('E4', 'C4')).toBe('Not C. Go 2 steps higher.')
  expect(hint('C5', 'D4')).toBe('Not D. Go 1 step lower.')
  expect(hint('F#4', 'F4')).toBe('Not F. The letter is right, so check the sharps and flats.')
})
test('the review says what was answered, without an octave', () => {
  const outcome = { step: { notes: [note('F#4')] }, clean: false, ms: null, helped: false, skipped: false }
  expect(missed([{ ...outcome, wrong: [note('F4')] }], true)).toEqual([{ name: 'F♯4', detail: 'answered F' }])
  expect(missed([{ ...outcome, wrong: [] }], true)).toEqual([{ name: 'F♯4', detail: 'needed the answer' }])
})
