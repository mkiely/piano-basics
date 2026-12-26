/** What a run says about the player: speed, mistakes, and how both change over time. No browser APIs here. */
import type { Clef, Context, Exercise, Lesson, Step } from './music/lessons.ts'
import { dayOf, type Days } from './practice-time.ts'
import { SIGHT_KEYS, signature, type KeyName } from './music/signatures.ts'
import { fullName, isBlack, note, pitchName, position, type Note } from './music/theory.ts'

/** How one step of a run went. */
export interface Outcome {
  step: Step
  /** Right first time, without being shown the keys. */
  clean: boolean
  /** From the previous right answer to this one. Null when there was no such moment, as on the first step. */
  ms: number | null
  /** Wrong notes heard, in order. */
  wrong: Note[]
  /** The keys were showing, the notes were played aloud, or a label on the staff named them, so a right answer doesn't prove they were read. */
  helped: boolean
  skipped: boolean
}

export const median = (values: number[]): number | null => {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/** Times each step, counting only while the app is listening. */
export class StepClock {
  private total = 0
  private since: number | null = null
  private timed = false

  run(now: number) { this.since ??= now }
  pause(now: number) {
    // An idle pause is dated back, perhaps to before the clock last started.
    if (this.since !== null) this.total += Math.max(0, now - this.since)
    this.since = null
  }
  /** End a step. A time needs a right answer at both ends, so the first step and any next to a skip have none. */
  lap(now: number, right: boolean): number | null {
    const running = this.since !== null
    this.pause(now)
    const ms = this.timed && right ? Math.round(this.total) : null
    this.total = 0
    this.timed = right
    if (running) this.run(now)
    return ms
  }
}

/** Such as "2 steps too high". For single notes only. */
export function howFar(expected: Note, played: Note): string {
  const semitones = played.midi - expected.midi
  const way = semitones > 0 ? 'high' : 'low'
  if (semitones % 12 === 0) {
    const octaves = Math.abs(semitones / 12)
    return `${octaves === 1 ? 'an octave' : `${octaves} octaves`} too ${way}`
  }
  const steps = Math.abs(position(played) - position(expected))
  if (steps === 0 && expected.alter !== 0 && played.alter === 0) return `missed the ${expected.alter > 0 ? 'sharp' : 'flat'}`
  // The spelling of a wrong black key is a guess, so go by the keys.
  if (steps === 0 || (Math.abs(semitones) === 1 && isBlack(played.midi))) return `a half step too ${way}`
  return `${steps} ${steps === 1 ? 'step' : 'steps'} too ${way}`
}

/** A chord's name, or the names of one or two notes. */
export const stepName = ({ notes, label }: Step) => (notes.length > 2 && label ? label : notes.map(fullName).join(' + '))
export const seconds = (ms: number) => `${ms < 9950 ? (ms / 1000).toFixed(1) : Math.round(ms / 1000)} s`
/** What the player moves between in a lesson. */
export const unitOf = (steps: Step[]) =>
  steps.every((s) => s.notes.length === 1) ? 'note' : steps.every((s) => s.notes.length > 2) ? 'chord' : 'step'

/** The changes that took much longer than usual, slowest first. */
export function slowest(outcomes: Outcome[], most = 3): { from: Step; to: Step; ms: number }[] {
  const typical = typicalTime(outcomes)
  if (typical === null) return []
  const seen = new Set<string>()
  return outcomes.flatMap((o, i) => (o.ms !== null && o.ms >= typical * 1.5 ? [{ from: outcomes[i - 1].step, to: o.step, ms: o.ms }] : []))
    .sort((a, b) => b.ms - a.ms)
    .filter(({ from, to }) => {
      const change = `${stepName(from)} ${stepName(to)}`
      return !seen.has(change) && seen.add(change)
    }).slice(0, most)
}
export const typicalTime = (outcomes: Outcome[]) => median(outcomes.flatMap((o) => o.ms ?? []))

/** Every note or chord missed in a run, with what happened instead. `named` is for answers on buttons, which have no octave. */
export function missed(outcomes: Outcome[], named = false): { name: string; detail: string }[] {
  const byName = new Map<string, Set<string>>()
  for (const o of outcomes.filter((o) => !o.clean)) {
    const name = stepName(o.step)
    const details = byName.get(name) ?? new Set()
    byName.set(name, details)
    // For chords the detector hears an extra note, but not which one was misread.
    for (const w of o.wrong) details.add(named ? `answered ${pitchName(w)}` : o.step.notes.length > 1 ? `heard ${fullName(w)} too` : `played ${fullName(w)}, ${howFar(o.step.notes[0], w)}`)
    if (!o.wrong.length) details.add(o.skipped ? 'skipped' : named ? 'needed the answer' : 'needed the keys')
  }
  return [...byName].map(([name, details]) => ({ name, detail: [...details].slice(0, 3).join('; ') }))
}

/** Notes the key signature raises or lowers that were played as if it didn't, most often first. */
export function signatureMisses(outcomes: Outcome[], key: KeyName): { name: string; times: number }[] {
  const times = new Map<string, number>()
  for (const { step: { notes: [n, ...more] }, wrong } of outcomes)
    if (!more.length && n.alter && n.alter === signature[key][n.letter] && wrong.some((w) => w.midi === n.midi - n.alter)) times.set(pitchName(n), (times.get(pitchName(n)) ?? 0) + 1)
  return [...times].map(([name, times]) => ({ name, times })).sort((a, b) => b.times - a.times)
}
export const describeSignatureMiss = ({ name, times }: { name: string; times: number }) =>
  `You missed the ${name} ${times === 1 ? 'once' : times === 2 ? 'twice' : `${times} times`}. The key signature makes every ${name[0]} ${'AEF'.includes(name[0]) ? 'an' : 'a'} ${name}.`

// ---- Runs over time

/** One finished run, as saved. */
export interface Run {
  at: number
  steps: number
  clean: number
  /** Typical time between right answers. */
  ms: number | null
  /** For lessons with a choice of key. */
  key?: KeyName
}
export const MOST_RUNS = 200
export const summarize = (outcomes: Outcome[], at: number, key?: KeyName): Run => {
  const ms = typicalTime(outcomes)
  return { at, steps: outcomes.length, clean: outcomes.filter((o) => o.clean).length, ms: ms === null ? null : Math.round(ms), ...(key && { key }) }
}
export const percent = (run: Run) => Math.round((100 * run.clean) / run.steps)

/** Runs needed before saying anything about a trend: three to compare at each end. */
export const TREND_RUNS = 6
export type Direction = 'better' | 'same' | 'worse'
export interface Trend { direction: Direction; from: number; to: number }
/** Compare the first few runs with the latest few, so one good or bad day doesn't decide it. */
function trend(values: number[], judge: (from: number, to: number) => Direction): Trend | null {
  if (values.length < TREND_RUNS) return null
  const some = Math.min(5, values.length >> 1)
  const [from, to] = [median(values.slice(0, some))!, median(values.slice(-some))!]
  return { direction: judge(from, to), from, to }
}
export const accuracyTrend = (runs: Run[]) =>
  trend(runs.map(percent), (from, to) => (to - from >= 5 ? 'better' : from - to >= 5 ? 'worse' : 'same'))
export const speedTrend = (runs: Run[]) =>
  trend(runs.flatMap((r) => r.ms ?? []), (from, to) => (to <= from * 0.9 ? 'better' : to >= from * 1.1 ? 'worse' : 'same'))

/** Trends in plain words. Empty until there are enough runs. */
export function describeTrends(runs: Run[]): { accuracy?: string; speed?: string } {
  const [accuracy, speed] = [accuracyTrend(runs), speedTrend(runs)]
  // Only the latest runs are kept, so the oldest one may no longer be the first.
  const then = runs.length < MOST_RUNS ? 'your first runs' : 'your earlier runs'
  return {
    accuracy: accuracy ? `${{ better: 'More accurate than', same: 'About as accurate as', worse: 'Less accurate than' }[accuracy.direction]} ${then}` : undefined,
    speed: speed ? `${{ better: 'Faster than', same: 'About as fast as', worse: 'Slower than' }[speed.direction]} ${then}` : undefined,
  }
}

/** The typical value of the runs up to each one, which shows a trend through the ups and downs. */
export const smooth = (values: (number | null)[], over = 5) =>
  values.map((v, i) => (v === null ? null : median(values.slice(Math.max(0, i - over + 1), i + 1).filter((x) => x !== null))))

/** What one lesson got out of a day. */
export interface DayReport {
  id: string
  /** Time practised, including runs left early. */
  ms: number
  /** Runs that count. */
  runs: number
  /** The best of them, in percent. */
  best: number | null
  /** The best before that day, when it is lower. */
  beaten: number | null
  /** The key of the best run, for lessons with a choice. */
  key?: KeyName
}
/** What a day's practice covered, the most time first. */
export function dayReport({ days, history, lessons }: { days: Days; history: Record<string, Run[]>; lessons: Record<string, { runs: number }> }, now: Date): DayReport[] {
  const day = dayOf(now)
  const that = (r: Run) => dayOf(new Date(r.at)) === day
  const ids = new Set([...Object.keys(days[day] ?? {}), ...Object.keys(history).filter((id) => history[id].some(that))])
  return [...ids].map((id): DayReport => {
    const all = history[id] ?? []
    const runs = all.filter(that)
    const top = runs.reduce<Run | null>((a, b) => (a && percent(a) >= percent(b) ? a : b), null)
    // A run in another key is no comparison.
    const before = all.filter((r) => !that(r) && r.at < now.getTime() && r.key === top?.key).map(percent)
    // Runs from before charts, or beyond the most that are kept, may have been better.
    const complete = (lessons[id]?.runs ?? 0) <= all.length
    const best = top && percent(top)
    const beaten = best !== null && before.length && complete && Math.max(...before) < best ? Math.max(...before) : null
    return { id, ms: days[day]?.[id] ?? 0, runs: runs.length, best, beaten, ...(top?.key && { key: top.key }) }
  }).sort((a, b) => b.ms - a.ms)
}

// ---- Mistakes that keep happening

/** One note or chord that has been missed, as saved. Forgotten after enough right answers. */
export interface Mistake {
  /** Chords only. */
  label?: string
  missed: number
  /** How many runs it was missed in. */
  runs: number
  /** Right answers in a row since the last miss. */
  streak: number
  /** The lessons it was missed in. */
  lessons: string[]
  /** What was played instead, for single notes. */
  played: Record<string, { times: number; runs: number }>
}
/** By where it is written and which notes, such as "treble:G4": the same note reads differently on the other staff. */
export type Mistakes = Record<string, Mistake>

const REPEAT_TIMES = 3
const REPEAT_RUNS = 2
export const FORGET_AFTER = 5

const NOTE = '[A-G](?:#{0,2}|b{0,2})\\d'
export const isNoteCode = (text: string) => new RegExp(`^${NOTE}$`).test(text)
export const isMistakeKey = (text: string) => new RegExp(`^(treble|bass|grand):${NOTE}( ${NOTE})*$`).test(text)
const code = (n: Note) => fullName(n).replace('𝄪', '##').replaceAll('♯', '#').replaceAll('♭', 'b')

export function mistakeKey(clef: Clef, { notes }: Step): string {
  const staff = clef !== 'grand' ? clef : notes.every((n) => n.midi < 60) ? 'bass' : notes.every((n) => n.midi >= 60) ? 'treble' : 'grand'
  return `${staff}:${notes.map(code).join(' ')}`
}

export function recordMistakes(old: Mistakes, lesson: { id: string; clef: Clef }, outcomes: Outcome[]): Mistakes {
  const next = { ...old }
  const inThisRun = new Set<string>()
  const firstTime = (what: string) => (inThisRun.has(what) ? 0 : (inThisRun.add(what), 1))
  for (const { step, clean, helped, wrong } of outcomes) {
    const key = mistakeKey(lesson.clef, step)
    const was = Object.hasOwn(next, key) ? next[key] : undefined
    if (clean) {
      if (!was || helped) continue
      if (was.streak + 1 >= FORGET_AFTER) delete next[key]
      else next[key] = { ...was, streak: was.streak + 1 }
      continue
    }
    const played = { ...was?.played }
    if (step.notes.length === 1)
      for (const name of new Set(wrong.map(code)))
        played[name] = { times: (played[name]?.times ?? 0) + 1, runs: (played[name]?.runs ?? 0) + firstTime(`${key} ${name}`) }
    next[key] = {
      ...(step.notes.length > 2 && step.label ? { label: step.label } : {}),
      // A mistake forgotten and made again within one run still happened in that run.
      missed: (was?.missed ?? 0) + 1, runs: Math.max(1, (was?.runs ?? 0) + firstTime(key)), streak: 0,
      lessons: [...new Set([...(was?.lessons ?? []), lesson.id])], played,
    }
    for (const p of Object.values(played)) p.runs = Math.max(1, p.runs)
  }
  return next
}

/**
 * For each single note, as "treble:A4": the finished lessons in a row in which it was right first time whenever it came up. `mistakes` can't
 * tell this, since it only has notes that were missed. 0 means missed the last time, and a note with no entry has shown nothing yet.
 */
export type Streaks = Record<string, number>
export const MOST_STREAK = 10
export const isStreakKey = (text: string) => isMistakeKey(text) && !text.includes(' ')

/**
 * Only runs that count can add to a streak: extra practice repeats notes just missed, which may be remembered instead of read, a section of a
 * test is too short, and in a guided run the keys were open. A miss is a miss in all of them.
 */
export function recordStreaks(old: Streaks, { clef }: { clef: Clef }, outcomes: Outcome[], counts: boolean): Streaks {
  // Chords don't say which of their notes was misread.
  const single = outcomes.filter((o) => o.step.notes.length === 1).map((o) => ({ ...o, key: mistakeKey(clef, o.step) }))
  const lost = new Set(single.filter((o) => !o.clean).map((o) => o.key))
  const read = new Set(single.filter((o) => counts && !o.helped && !lost.has(o.key)).map((o) => o.key))
  const next = { ...old }
  for (const key of lost) next[key] = 0
  for (const key of read) next[key] = Math.min(MOST_STREAK, (next[key] ?? 0) + 1)
  return next
}

export interface Repeat { key: string; step: Step; instead?: Note }
const often = ({ times, runs }: { times: number; runs: number }) => times >= REPEAT_TIMES && runs >= REPEAT_RUNS
/** Mistakes that keep happening, the most frequent first. With a lesson, only those made in it. */
export function repeated(mistakes: Mistakes, lessonId?: string): Repeat[] {
  return Object.entries(mistakes)
    .filter(([, m]) => often({ times: m.missed, runs: m.runs }) && (!lessonId || m.lessons.includes(lessonId)))
    .sort(([, a], [, b]) => b.missed - a.missed)
    .map(([key, m]) => {
      const [name] = Object.entries(m.played).filter(([, p]) => often(p)).sort(([, a], [, b]) => b.times - a.times)[0] ?? []
      return { key, step: { notes: key.split(':')[1].split(' ').map(note), label: m.label }, instead: name ? note(name) : undefined }
    })
}
export const describeRepeat = ({ step, instead }: Repeat) =>
  instead ? `You often play ${fullName(instead)} when the note is ${fullName(step.notes[0])}`
    : step.notes.length > 2 && step.label ? `You often miss ${step.label} (${step.notes.map(fullName).join(' ')})`
    : `You often miss ${stepName(step)}`

/** The key whose signature explains the most of these notes. In any other, they would need accidentals, which give the answer away. */
function keyFor(lesson: Lesson, items: Repeat[], ctx: Context): KeyName | undefined {
  if (!lesson.keyed) return undefined
  const explained = (key: KeyName) => items.filter(({ step }) => step.notes.every((n) => n.alter === (signature[key][n.letter] ?? 0))).length
  return [...(ctx.key ? [ctx.key] : []), ...SIGHT_KEYS].filter((key) => lesson.generate({ ...ctx, key }))
    .reduce<KeyName | undefined>((best, key) => (best && explained(best) >= explained(key) ? best : key), undefined)
}

/** A step taken out of its lesson has nothing held under it. A label on a single note is about its neighbours, such as "3rd", so it goes too. */
export const onItsOwn = ({ notes, label, fingers, staves, unchecked }: Step): Step => ({ notes, label: notes.length > 1 ? label : undefined, fingers, ...(staves && { staves }), ...(unchecked && { unchecked }) })

/** An exercise on the repeated mistakes, with one or two other notes between them so that each has to be read. Null if none fit the piano. */
export function practiseRepeats(lesson: Lesson, mistakes: Mistakes, ctx: Context): Exercise | null {
  const fits = (s: Step) => s.notes.every((n) => n.midi >= ctx.range.low && n.midi <= ctx.range.high)
  const items = repeated(mistakes, lesson.id).filter((r) => fits(r.step)).slice(0, 6)
  const normal = lesson.generate({ ...ctx, key: keyFor(lesson, items, ctx) })
  if (!items.length || !normal) return null
  const others = normal.steps.map(onItsOwn)
  const same = (a: Step | undefined, b: Step) => !!a && a.notes.map((n) => n.midi).join() === b.notes.map((n) => n.midi).join()
  // Saved mistakes don't include fingers. The lesson gives them again if it happens to ask for the same thing.
  const fingersFor = (s: Step) => others.find((o) => same(o, s))?.fingers
  const steps: Step[] = []
  for (let i = 0; i < Math.max(6, items.length * 2); i++) {
    const { step, instead } = items[i % items.length]
    // The note it is mistaken for makes the best neighbour, where it is written on the same staff.
    const near = instead && Math.abs(position(instead) - position(step.notes[0])) <= 4 && (lesson.clef !== 'grand' || instead.midi >= 60 === step.notes[0].midi >= 60)
    for (let gap = 1 + Math.floor(ctx.random() * 2); gap > 0; gap--) {
      const choices = others.filter((c) => !same(steps.at(-1), c) && !same(step, c))
      const confused: Step | undefined = near && ctx.random() < 0.4 ? { notes: [instead], fingers: fingersFor({ notes: [instead] }) } : undefined
      const between = confused && fits(confused) && !same(steps.at(-1), confused) ? confused : choices[Math.floor(ctx.random() * choices.length)]
      if (between) steps.push(between)
    }
    if (!same(steps.at(-1), step)) steps.push({ ...step, fingers: fingersFor(step) })
  }
  return { key: normal.key, steps }
}
