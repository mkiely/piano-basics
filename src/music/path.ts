/** The learning path: lessons in order, with a test at the end of each level. No browser APIs here. */
import type { Range } from '../piano.ts'
import type { Outcome, Run } from '../progress.ts'
import { pick } from './chance.ts'
import { lessons, sample, type Context, type Exercise, type Lesson } from './lessons.ts'
import type { KeyName } from './signatures.ts'
import type { Topic } from './topics.ts'

export interface Level {
  /** Its place in the path, which is also how it is saved. */
  id: number
  name: string
  blurb: string
  lessons: string[]
  /** Pages to read along the way. */
  theory: Topic['id'][]
}
const level = (id: number, name: string, blurb: string, lessons: string[], theory: Topic['id'][]): Level => ({ id, name, blurb, lessons, theory })

/** The order is our own judgement, guided by common beginner courses. It isn't equivalent to any exam grade. */
export const levels: Level[] = [
  level(1, 'First notes', 'Five notes for each hand, read and by ear', ['first-notes', 'first-bass', 'five-finger', 'five-finger-left', 'echo'], ['posture', 'keyboard-map', 'alphabet']),
  level(2, 'Steps and skips', 'Neighbouring notes, and hands taking turns', ['steps-skips-right', 'steps-skips-left', 'seconds-thirds', 'alternating'], ['staff', 'note-values']),
  level(3, 'The whole staff', 'Every line and space, for both hands', ['treble', 'bass', 'grand', 'fourths-fifths', 'intervals-left', 'contrary'], ['every-note', 'time-signatures', 'intervals']),
  level(4, 'Sharps, flats and keys', 'Black keys, and what a key signature does', ['accidentals', 'five-finger-keys', 'sight-five', 'sight-five-left'], ['half-steps', 'key-signatures']),
  level(5, 'First chords and scale', 'Triads for each hand, C major, and major or minor by ear', ['major', 'minor', 'left-triads', 'broken', 'broken-left', 'major-minor-ear', 'c-major', 'c-major-left'], ['chords', 'scales']),
  level(6, 'Moving around', 'Chords in other shapes, and three more scales', ['inversions', 'inversions-left', 'chord-switching', 'chord-melody', 'g-major', 'g-major-left', 'f-major', 'f-major-left', 'd-major', 'd-major-left', 'sight-octave', 'sight-octave-left'], ['circle-of-fifths', 'fingerings']),
  level(7, 'Hands together', 'Two hands at once, and minor scales', ['together', 'holding', 'a-natural-minor', 'a-minor', 'e-minor', 'd-minor', 'scale-apart', 'scale-together', 'sight-grand'], ['minor-keys', 'symbols']),
  level(8, 'Harmony and range', 'Chords that lead home, sevenths, ledger lines, and reading with both hands', ['ledger', 'progressions', 'cadence', 'cadence-left', 'accompaniment', 'chords-fifths', 'chords-octaves', 'scale-tenths', 'sevenths', 'intervals', 'sight-together'], ['roman-numerals', 'review']),
]
export const lessonOf = (id: string) => lessons.find((l) => l.id === id)!

/** The path picks the key for sight reading. Always the same easy one would prove little, so C major is left out. */
export const PATH_KEYS: KeyName[] = ['G', 'F', 'D', 'Am', 'Dm']
/** Drills use all of their few keys. */
export const pathKeysOf = (lesson: Lesson) => lesson.keys ?? PATH_KEYS
const keysFor = (lesson: Lesson, range: Range): (KeyName | undefined)[] => (lesson.keyed ? pathKeysOf(lesson) : [undefined]).filter((key) => sample(lesson, range, key))
/** Lessons that need more keys than the piano has are left out of the path. */
export const fitsPath = (lesson: Lesson, range: Range) => keysFor(lesson, range).length > 0
export function pathKey(lesson: Lesson, range: Range, random: () => number): KeyName | undefined {
  const keys = keysFor(lesson, range)
  return pick(random, keys)
}

// ---- When a lesson is ready

/** Starting numbers, to be tuned once there are real scores. */
export const READY = { percent: 90, runs: 2, steps: 30 }
const isGood = (clean: number, steps: number, percent = READY.percent) => clean * 100 >= percent * steps
/** Rounded down, so that a score just short of a limit never looks as if it reached it. */
const share = (clean: number, steps: number) => Math.floor((100 * clean) / steps)

interface Standing { ready: boolean;
  /** Right first time in the latest runs together. Null before the first run. */
  percent: number | null
  runs: number
  /** Those runs are enough to judge by. */
  enough: boolean }

/** The fewest runs up to this one that are enough to judge by, or all of them. */
function latest(runs: Run[], end: number) {
  let [clean, steps, count] = [0, 0, 0]
  const enough = () => count >= READY.runs && steps >= READY.steps
  for (let i = end; i >= 0 && !enough(); i--) {
    clean += runs[i].clean
    steps += runs[i].steps
    count++
  }
  return { clean, steps, count, enough: enough() }
}
/** Ready once is ready for good, so every run is looked at, not only the last few. */
export function standing(runs: Run[]): Standing {
  const now = latest(runs, runs.length - 1)
  const ready = runs.some((_, i) => {
    const then = latest(runs, i)
    return then.enough && isGood(then.clean, then.steps)
  })
  return { ready, percent: now.steps ? share(now.clean, now.steps) : null, runs: now.count, enough: now.enough }
}
export function describeStanding({ ready, percent, runs, enough }: Standing): string {
  if (ready) return 'Ready for the test'
  if (percent === null) return 'Not played yet'
  if (!enough) return `${percent}% so far. Play it again to be sure.`
  return `${percent}% over your last ${runs} runs. ${READY.percent}% makes it ready.`
}

// ---- Tests

interface TestResult {
  /** The latest attempt. */
  at: number
  percent: number
  /** The lessons that let it down. Empty after a pass. */
  weak: string[]
  /** When it was first passed. A later attempt can't undo that. */
  passed?: number
}
/** By level. */
export type Tests = Record<string, TestResult>

/** Every section is this long. One mistake in a section is fine, and so is a second. */
export const SECTION = 8
/** Chord lessons use a little over half of the length they are given, so this is enough for a section of any lesson. */
const ENOUGH = 14
/** Sections from earlier levels. */
const REVIEWS = 2
export const PASS = { overall: 85, section: 70 }

export interface Section { lesson: Lesson; exercise: Exercise }
/** New music for a test: a short section for each lesson of the level, then a few from earlier levels. */
export function makeTest({ id, lessons: own }: Level, range: Range, random: () => number): Section[] {
  const fitting = (ids: string[]) => ids.map(lessonOf).filter((l) => fitsPath(l, range))
  const earlier = fitting(levels.filter((l) => l.id < id).flatMap((l) => l.lessons))
  const reviews = Array.from({ length: Math.min(REVIEWS, earlier.length) }, () => earlier.splice(Math.floor(random() * earlier.length), 1)[0])
  return [...fitting(own), ...reviews].flatMap((lesson) => {
    // Weights are for practice: a test full of someone's worst notes wouldn't be fair. Sight reading has to end where its line does.
    const context: Context = { random, range, weight: () => 0, length: lesson.keyed && !lesson.keys ? SECTION : ENOUGH, key: pathKey(lesson, range, random) }
    const exercise = lesson.generate(context)
    return exercise ? [{ lesson, exercise: { ...exercise, steps: exercise.steps.slice(0, SECTION) } }] : []
  })
}

export interface Grade { passed: boolean; percent: number; weak: string[]; sections: { id: string; percent: number; weak: boolean }[] }
export function grade(sections: { id: string; outcomes: Pick<Outcome, 'clean'>[] }[]): Grade {
  const scores = sections.map(({ id, outcomes }) => ({ id, steps: outcomes.length, clean: outcomes.filter((o) => o.clean).length }))
  const [clean, steps] = [scores.reduce((n, s) => n + s.clean, 0), scores.reduce((n, s) => n + s.steps, 0)]
  const below = (percent: number) => scores.filter((s) => !isGood(s.clean, s.steps, percent)).map((s) => s.id)
  const low = below(PASS.section)
  const passed = steps > 0 && !low.length && isGood(clean, steps, PASS.overall)
  // When no section is bad enough alone, the ones that pulled the total down are.
  const weak = passed ? [] : low.length ? low : below(PASS.overall)
  return { passed, percent: share(clean, steps), weak, sections: scores.map((s) => ({ id: s.id, percent: share(s.clean, s.steps), weak: weak.includes(s.id) })) }
}
export const afterTest = (old: TestResult | undefined, { passed, percent, weak }: Grade, at: number): TestResult => {
  const first = old?.passed ?? (passed ? at : undefined)
  return { at, percent, weak, ...(first !== undefined && { passed: first }) }
}

// ---- Where the player is

interface Saved { history: Record<string, Run[]>; tests: Tests }
/** Runs in keys the path doesn't use are left out: C major would be easier. */
export const pathRuns = ({ history }: Pick<Saved, 'history'>, lesson: Lesson) =>
  (history[lesson.id] ?? []).filter((r) => !lesson.keyed || (r.key !== undefined && pathKeysOf(lesson).includes(r.key)))

/** The first level still to pass, or null when the path is finished. Passing a level's test also settles the ones before it. */
export function currentLevel({ tests }: Pick<Saved, 'tests'>, range: Range): Level | null {
  const passed = Math.max(0, ...levels.filter((l) => tests[l.id]?.passed !== undefined).map((l) => l.id))
  // A small piano may have no lesson at all from a level, and so no test to pass.
  return levels.find((l) => l.id > passed && l.lessons.some((id) => fitsPath(lessonOf(id), range))) ?? null
}

interface LevelState {
  /** Its lessons can be played from the path. Every lesson is always open in the menus. */
  open: boolean
  /** Its own test, or a later one, has been passed. */
  passed: boolean
  lessons: { lesson: Lesson; fits: boolean; standing: Standing }[]
  /** `early` is for players who already know the level. `waiting` is after failing, until the weak lessons go well. */
  test: 'passed' | 'ready' | 'early' | 'waiting' | 'none'
  /** What is still to be played well before another try. */
  weak: Lesson[]
}
export function levelState(level: Level, saved: Saved, range: Range): LevelState {
  const current = currentLevel(saved, range)
  const last = saved.tests[level.id] as TestResult | undefined
  const items = level.lessons.map((id) => {
    const lesson = lessonOf(id)
    return { lesson, fits: fitsPath(lesson, range), standing: standing(pathRuns(saved, lesson)) }
  })
  const fitting = items.filter((i) => i.fits)
  const weak = !last || last.passed !== undefined ? [] : last.weak.flatMap((id) => lessons.filter((l) => l.id === id))
    .filter((l) => fitsPath(l, range) && !pathRuns(saved, l).some((r) => r.at > last.at && isGood(r.clean, r.steps)))
  const passed = !current || level.id < current.id
  const test = !fitting.length ? 'none' : last?.passed !== undefined ? 'passed' : weak.length ? 'waiting' : last || fitting.every((i) => i.standing.ready) ? 'ready' : 'early'
  return { open: !current || level.id <= current.id, passed, lessons: items, test, weak }
}

/** What to do next, in a few words. */
export function nextStep(saved: Saved, range: Range): string {
  const current = currentLevel(saved, range)
  if (!current) return 'Every level passed'
  const { lessons, test, weak } = levelState(current, saved, range)
  const next = weak.at(0) ?? (test === 'ready' ? undefined : lessons.find((l) => l.fits && !l.standing.ready)?.lesson)
  return `Level ${current.id}, next: ${next ? next.name : 'the test'}`
}
