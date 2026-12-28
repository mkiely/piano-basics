import { expect, test } from 'vitest'
import { lessons } from '../src/music/lessons.ts'
import { afterTest, currentLevel, fitsPath, grade, lessonOf, levels, levelState, makeTest, nextStep, pathKeysOf, pathRuns, SECTION, standing, type Tests } from '../src/music/path.ts'
import { lowestKeys, pianoRange, SIZES } from '../src/piano.ts'
import type { Run } from '../src/progress.ts'
import { rng } from './piano.ts'

const full = { low: 21, high: 108 }
const run = (clean: number, steps = 20, at = 1, key?: Run['key']): Run => ({ at, steps, clean, ms: null, ...(key && { key }) })
const passed = (...ids: number[]): Tests => Object.fromEntries(ids.map((id) => [id, { at: 1, percent: 90, weak: [], passed: 1 }]))
const state = (id: number, history: Record<string, Run[]> = {}, tests: Tests = {}, range = full) => levelState(levels[id - 1], { history, tests }, range)

test('every lesson is on the path once, and levels are numbered in order', () => {
  expect(levels.flatMap((l) => l.lessons).sort()).toEqual(lessons.filter((l) => !l.away).map((l) => l.id).sort())
  expect(levels.map((l) => l.id)).toEqual(levels.map((_, i) => i + 1))
})

test('a lesson is ready after two good runs of at least 30 steps together', () => {
  const ready = (...runs: Run[]) => standing(runs).ready
  expect([ready(), ready(run(40, 40)), ready(run(18), run(18)), ready(run(18), run(17))]).toEqual([false, false, true, false])
  // A chord run has only 12.
  expect([ready(run(12, 12), run(12, 12)), ready(run(12, 12), run(12, 12), run(9, 12))]).toEqual([false, true])
  // Only the latest runs count, so a bad start is forgotten.
  expect(ready(run(2), run(5), run(18), run(19))).toBe(true)
})
test('ready is never lost', () => {
  expect(standing([run(19), run(19), run(3), run(3)])).toMatchObject({ ready: true, percent: 15 })
})
test('sight reading counts only in the keys of the path', () => {
  const history = { 'sight-five': [run(20, 20, 1, 'C'), run(20, 20, 2, 'G'), run(20, 20, 3)] }
  expect(pathRuns({ history }, lessonOf('sight-five'))).toEqual([history['sight-five'][1]])
})

test('tests have a full section for each lesson, on every piano', () => {
  for (const keys of Object.keys(SIZES).map(Number)) for (const lowest of lowestKeys(keys)) {
    const range = pianoRange({ keys, lowest })
    for (const level of levels) {
      const sections = makeTest(level, range, rng(keys + lowest))
      const own = level.lessons.filter((id) => fitsPath(lessonOf(id), range))
      expect(sections.slice(0, own.length).map((s) => s.lesson.id)).toEqual(own)
      expect(new Set(sections.map((s) => s.lesson.id)).size).toBe(sections.length)
      for (const { lesson, exercise } of sections) {
        expect(exercise.steps.length, lesson.id).toBe(SECTION)
        if (lesson.keyed) expect(pathKeysOf(lesson)).toContain(exercise.key)
        for (const n of exercise.steps.flatMap((s) => s.notes)) expect(n.midi >= range.low && n.midi <= range.high).toBe(true)
      }
    }
  }
})
test('later tests go back over two earlier lessons', () => {
  expect(makeTest(levels[0], full, rng(1)).length).toBe(levels[0].lessons.length)
  const ids = makeTest(levels[3], full, rng(1)).map((s) => s.lesson.id)
  const own = levels[3].lessons.length
  expect(ids.length).toBe(own + 2)
  for (const id of ids.slice(own)) expect(levels.slice(0, 3).some((l) => l.lessons.includes(id))).toBe(true)
})

const marks = (...clean: number[]) => grade(clean.map((n, i) => ({ id: `s${i}`, outcomes: Array.from({ length: 8 }, (_, k) => ({ clean: k < n })) })))
test('passing takes 85% overall and 70% in each section', () => {
  expect(marks(8, 7, 6)).toMatchObject({ passed: true, percent: 87, weak: [] })
  expect(marks(8, 8, 8, 5)).toMatchObject({ passed: false, percent: 90, weak: ['s3'] })
  // No section failed alone, so the ones below the overall mark are to blame.
  expect(marks(7, 7, 6)).toMatchObject({ passed: false, percent: 83, weak: ['s2'] })
})
test('a pass is kept, whatever happens later', () => {
  const pass = afterTest(undefined, marks(8, 8), 5)
  expect(pass).toEqual({ at: 5, percent: 100, weak: [], passed: 5 })
  expect(afterTest(pass, marks(8, 2), 9)).toMatchObject({ at: 9, weak: ['s1'], passed: 5 })
  expect(afterTest(undefined, marks(8, 2), 9)).not.toHaveProperty('passed')
})

test('passing a test opens the next level, and settles the ones before', () => {
  expect([1, 2, 3].map((id) => state(id).open)).toEqual([true, false, false])
  expect([1, 2, 3].map((id) => state(id, {}, passed(1)).open)).toEqual([true, true, false])
  // Someone who already plays starts at level 4.
  expect([1, 4, 5, 6].map((id) => state(id, {}, passed(4))).map(({ open, passed }) => [open, passed])).toEqual([[true, true], [true, true], [true, false], [false, false]])
  expect(currentLevel({ tests: passed(8) }, full)).toBeNull()
})
test('a test may be taken early, and again once the weak lessons go well', () => {
  const good = [run(20), run(20)]
  expect(state(2).test).toBe('early')
  expect(state(2, Object.fromEntries(levels[1].lessons.map((id) => [id, good]))).test).toBe('ready')
  const failed: Tests = { 2: { at: 10, percent: 60, weak: ['alternating', 'treble'] } }
  // Runs from before the test don't open it again.
  expect(state(2, { alternating: good }, failed)).toMatchObject({ test: 'waiting', weak: [{ id: 'alternating' }, { id: 'treble' }] })
  expect(state(2, { alternating: [run(18, 20, 11)], treble: [run(17, 20, 11)] }, failed)).toMatchObject({ test: 'waiting', weak: [{ id: 'treble' }] })
  expect(state(2, { alternating: [run(18, 20, 11)], treble: [run(18, 20, 11)] }, failed)).toMatchObject({ test: 'ready', weak: [] })
})
test('a small piano is never stuck', () => {
  for (const keys of [25, 37]) for (const lowest of lowestKeys(keys)) {
    const range = pianoRange({ keys, lowest })
    let tests: Tests = {}
    for (let level = currentLevel({ tests }, range), tries = 0; level; level = currentLevel({ tests }, range)) {
      expect(++tries).toBeLessThanOrEqual(levels.length)
      expect(makeTest(level, range, rng(1)).length).toBeGreaterThan(0)
      tests = { ...tests, ...passed(level.id) }
    }
  }
})
test('says what to do next', () => {
  const good = [run(20), run(20)]
  const next = (history: Record<string, Run[]>, tests: Tests = {}) => nextStep({ history, tests }, full)
  expect(next({})).toBe('Level 1, next: First five notes')
  expect(next(Object.fromEntries(levels[0].lessons.map((id) => [id, good])))).toBe('Level 1, next: the test')
  expect(next({}, { 1: { at: 5, percent: 50, weak: ['five-finger'] } })).toBe('Level 1, next: Five-finger patterns')
  expect(next({}, passed(8))).toBe('Every level passed')
})
