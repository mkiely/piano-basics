import { expect, test } from 'vitest'
import { Follower } from '../src/audio/follow.ts'
import { all, exercise, follow } from './follow-cases.ts'
import { RATE } from './piano.ts'

test('nothing played is all missed, and the music goes on', () => {
  const steps = exercise('first-notes')
  expect(follow(steps, 90, { played: () => null })).toEqual({ heard: [], missed: all(steps) })
})
test('a note left out is missed, and its neighbours are not', () => {
  const steps = exercise('first-notes')
  expect(follow(steps, 90, { played: (m, i) => (i === 4 ? null : m) }).missed).toEqual([4])
})
test('a wrong note is missed, even with the pedal down', () => {
  const steps = exercise('sight-octave')
  expect(follow(steps, 80, { pedal: true, played: (m, i) => (i === 3 ? m + 1 : m) }).missed).toContain(3)
})
test('after a reset it listens again from the step it is given', () => {
  const steps = exercise('first-notes')
  const follower = new Follower(RATE)
  const quiet = new Float32Array(follower.size)
  const due = (i: number) => ({ notes: [steps[i].notes[0].midi], at: i })
  const run = (from: number, to: number) => {
    const missed: number[] = []
    for (let t = from; t < to; t += 0.05) missed.push(...follower.process(quiet, t, steps.length, due, 1).missed)
    return missed
  }
  expect(run(0, 3)).toEqual([0, 1, 2])
  follower.reset(1)
  expect(run(0.5, 3)).toEqual([1, 2])
})
