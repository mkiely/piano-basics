import { expect, test } from 'vitest'
import { checked, lessons, type Step } from '../src/music/lessons.ts'
import { context, midis } from './made.ts'
import { play, render } from './piano.ts'

/** Play steps one after another, and expect the detector to follow them all. `checks` leaves out notes that can't be confirmed. */
export function followed(steps: number[][], seed = 11, checks = steps) {
  const strikes = steps.flatMap((s, i) => s.map((midi) => ({ at: 0.4 + i * 0.9, midi, release: 1.05 + i * 0.9 })))
  const also = (i: number) => steps[i].filter((m) => !checks[i].includes(m))
  expect(play(checks, render(strikes, 0.8 + steps.length * 0.9, { seed }), undefined, also, (i) => steps[i])).toMatchObject({ step: steps.length, wrong: [] })
}

export const followedSteps = (steps: Step[], seed?: number) => followed(steps.map(midis), seed, steps.map((s) => checked(s).map((n) => n.midi)))

const PARTS = 3
/** One part of the lessons. Kept in several test files, which run in parallel. */
export const hearsLessons = (part: number) =>
  test.each(lessons.filter((_, i) => i % PARTS === part).map((l) => [l.id, l] as const))('%s can be played from start to finish by ear', (_, lesson) => {
    followedSteps(lesson.generate(context(3, { length: 14 }))!.steps)
  })
