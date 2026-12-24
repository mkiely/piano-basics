import { expect, test } from 'vitest'
import { lessons } from '../src/music/lessons.ts'
import { play, render, rng } from './piano.ts'

/** Play steps one after another, and expect the detector to follow them all. */
export function followed(steps: number[][], seed = 11) {
  const strikes = steps.flatMap((s, i) => s.map((midi) => ({ at: 0.4 + i * 0.9, midi, release: 1.05 + i * 0.9 })))
  expect(play(steps, render(strikes, 0.8 + steps.length * 0.9, { seed }))).toMatchObject({ step: steps.length, wrong: [] })
}

const PARTS = 3
/** One part of the lessons. Kept in several test files, which run in parallel. */
export const hearsLessons = (part: number) =>
  test.each(lessons.filter((_, i) => i % PARTS === part).map((l) => [l.id, l] as const))('%s can be played from start to finish by ear', (_, lesson) => {
    followed(lesson.generate({ random: rng(3), length: 14, weight: () => 0, range: { low: 21, high: 108 } })!.steps.map((s) => s.notes.map((n) => n.midi)))
  })
