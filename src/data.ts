/** What the app saves, and how to check it. No browser APIs here. */
import { isBlack } from './music/theory.ts'
import { type Tests } from './music/path.ts'
import { isKeyName, SIGHT_KEYS, type KeyName } from './music/signatures.ts'
import { isReferences, USUAL, type References } from './music/references.ts'
import { SIZES } from './piano.ts'
import { GOALS, isDay, MOST_DAYS, type Days, type Times } from './practice-time.ts'
import { RHYTHMS, type Rhythm } from './music/pace.ts'
import { FORGET_AFTER, isMistakeKey, isNoteCode, isStreakKey, MOST_RUNS, MOST_STREAK, type Mistakes, type Run, type Streaks } from './progress.ts'

export const THEMES = { device: 'Match device', light: 'Light', dark: 'Dark', paper: 'Warm paper', contrast: 'High contrast' }
export type Theme = keyof typeof THEMES

export const TEMPO = { min: 30, max: 240 }
export const MAX_BEATS = 8

export interface Data {
  theme: Theme
  length: number
  showNames: boolean
  /** Write chords and keys in words, such as "C minor" for Cm. */
  spellOut: boolean
  /** Label a few lines and spaces on the staff, to count the other notes from. */
  showReferences: boolean
  /** Which ones, for each staff. */
  references: References
  /** Mark the notes the player keeps missing. */
  markRepeats: boolean
  /** Keep the keyboard strip open, showing the key for every note. */
  keysOpen: boolean
  /** Show the usual finger on each lit key, in lessons that have one. */
  showFingers: boolean
  /** The key for sight reading, or a different one each time. */
  sightKey: KeyName | 'any'
  /** Sight reading hides each note when its turn comes, so the eyes have to be on the next. */
  readAhead: boolean
  /** Lessons scroll at the tempo instead of waiting for each note. */
  scrolling: boolean
  /** The note lengths in lessons that scroll. */
  rhythm: Rhythm
  /** Minutes of practice to aim for each week, or 0 for no goal. */
  weeklyGoal: number
  tuningCents: number
  sensitivity: 'low' | 'normal' | 'high'
  /** How many keys the piano has, and the MIDI number of the lowest. See `pianoRange`. */
  keys: number
  lowest: number
  metronomeOn: boolean
  /** Beats per minute. */
  tempo: number
  beatsPerBar: number
  accent: boolean
  /** Off means the beat is only shown. */
  clickSound: boolean
  lessons: Record<string, { best: number; runs: number }>
  misses: Record<number, number>
  /** Finished runs of each lesson, oldest first. */
  history: Record<string, Run[]>
  mistakes: Mistakes
  /** How steadily each note is read, with the reference notes as they are now. */
  streaks: Streaks
  /** Time spent in each lesson, ever. Includes lessons left early. */
  practised: Times
  /** The same for each of the latest days. */
  days: Days
  /** The latest try at each level's test in the learning path. */
  tests: Tests
}

/**
 * Version of the saved data. Data from before versions existed counts as 0 and has the same shape as 1.
 * 2 added `history` and `mistakes`. 3 split one entry into the device's and one for each profile. 4 added `practised` and `days`. 5 added `key` to runs. 6 added `tests`. 7 added `streaks`.
 * 8 added `inTime` to runs.
 * Raise it, and convert older data at the top of `readData`, when a saved value changes meaning.
 * A new setting only needs a default and a check. Raise it for new history too, as 2 did: an older copy of the app that is
 * still open leaves out what it doesn't know, and would save without it.
 */
export const VERSION = 8

/** What "Clear progress" goes back to. */
export const noProgress = { lessons: {}, misses: {}, history: {}, mistakes: {}, streaks: {}, practised: {}, days: {}, tests: {} }
export const defaults: Data = {
  theme: 'device', length: 20, showNames: false, spellOut: true, showReferences: false, references: USUAL, markRepeats: true, keysOpen: false, showFingers: false, sightKey: 'any', readAhead: false, scrolling: false, rhythm: 'even', weeklyGoal: 0, tuningCents: 0, sensitivity: 'normal',
  keys: 88, lowest: 21, metronomeOn: false, tempo: 72, beatsPerBar: 4, accent: true, clickSound: true, ...noProgress,
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isBoolean = (v: unknown) => typeof v === 'boolean'
const within = (low: number, high: number) => (v: unknown) => typeof v === 'number' && v >= low && v <= high
const wholeWithin = (low: number, high: number) => (v: unknown) => Number.isInteger(v) && within(low, high)(v)
const count = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0

type Collection = keyof typeof noProgress
const settings: { [K in Exclude<keyof Data, Collection>]: (v: unknown) => boolean } = {
  theme: (v) => typeof v === 'string' && Object.hasOwn(THEMES, v),
  length: (v) => v === 10 || v === 20 || v === 40,
  showNames: isBoolean,
  spellOut: isBoolean,
  showReferences: isBoolean,
  references: isReferences,
  markRepeats: isBoolean,
  keysOpen: isBoolean,
  showFingers: isBoolean,
  sightKey: (v) => v === 'any' || SIGHT_KEYS.some((k) => k === v),
  readAhead: isBoolean,
  scrolling: isBoolean,
  rhythm: (v) => typeof v === 'string' && Object.hasOwn(RHYTHMS, v),
  weeklyGoal: (v) => GOALS.some((g) => g === v),
  tuningCents: within(-100, 100),
  sensitivity: (v) => v === 'low' || v === 'normal' || v === 'high',
  keys: (v) => typeof v === 'number' && Object.hasOwn(SIZES, v),
  lowest: (v) => wholeWithin(21, 84)(v) && !isBlack(v as number),
  metronomeOn: isBoolean,
  tempo: wholeWithin(TEMPO.min, TEMPO.max),
  beatsPerBar: wholeWithin(1, MAX_BEATS),
  accent: isBoolean,
  clickSound: isBoolean,
}
const isScore = (_: string, v: unknown) => isRecord(v) && within(0, 100)(v.best) && count(v.runs)
const isMiss = (midi: string, v: unknown) => /^\d{1,3}$/.test(midi) && Number(midi) <= 127 && within(0, 4)(v)
const positive = (v: unknown) => count(v) && (v as number) > 0
const isInTime = (v: unknown) => isRecord(v) && positive(v.of) && wholeWithin(0, v.of as number)(v.kept) && wholeWithin(TEMPO.min, TEMPO.max)(v.tempo)
const isRun = (v: unknown): v is Run => isRecord(v) && within(0, 8.64e15)(v.at) && positive(v.steps) && wholeWithin(0, v.steps as number)(v.clean)
  && (v.ms === null || count(v.ms)) && (v.key === undefined || isKeyName(v.key)) && (v.inTime === undefined || isInTime(v.inTime))
const isPlayed = ([name, v]: [string, unknown]) => isNoteCode(name) && isRecord(v) && positive(v.times) && positive(v.runs)
const isMistake = (key: string, v: unknown) => isMistakeKey(key) && isRecord(v) && positive(v.missed) && positive(v.runs)
  && wholeWithin(0, FORGET_AFTER - 1)(v.streak) && (v.label === undefined || typeof v.label === 'string')
  && Array.isArray(v.lessons) && v.lessons.every((l) => typeof l === 'string') && isRecord(v.played) && Object.entries(v.played).every(isPlayed)

const isTimes = (v: unknown): v is Times => isRecord(v) && Object.values(v).every(positive)

const isTest = (level: string, v: unknown) => /^[1-9]\d?$/.test(level) && isRecord(v) && isTime(v.at) && within(0, 100)(v.percent)
  && Array.isArray(v.weak) && v.weak.every((l) => typeof l === 'string') && (v.passed === undefined || isTime(v.passed))

export interface Reading {
  data: Data
  /** The data came from a later version of the app, so some of it may not be understood. */
  newer: boolean
  /** Something was unusable and was replaced by its default or left out. */
  damaged: boolean
}

/** Keep every usable value and replace the rest. Missing values are normal: older versions had fewer settings. */
export function readData(value: unknown): Reading {
  if (!isRecord(value)) return { data: defaults, newer: false, damaged: true }
  const version = value.version ?? 0
  let damaged = !count(version)
  const data: Record<string, unknown> = { ...defaults }

  for (const [name, valid] of Object.entries(settings)) {
    if (value[name] === undefined) continue
    if (valid(value[name])) data[name] = value[name]
    else damaged = true
  }
  const entries = (name: Collection, valid: (key: string, v: unknown) => boolean) => {
    const from = value[name]
    if (from === undefined) return []
    if (!isRecord(from)) {
      damaged = true
      return []
    }
    const all = Object.entries(from)
    const good = all.filter(([k, v]) => valid(k, v))
    if (good.length < all.length) damaged = true
    return good
  }
  data.lessons = Object.fromEntries(entries('lessons', isScore).map(([id, v]) => {
    const { best, runs } = v as Data['lessons'][string]
    return [id, { best, runs }]
  }))
  data.misses = Object.fromEntries(entries('misses', isMiss))
  data.history = Object.fromEntries(entries('history', (_, v) => Array.isArray(v)).map(([id, v]) => {
    const good = (v as unknown[]).filter(isRun)
    if (good.length < (v as unknown[]).length) damaged = true
    return [id, good.slice(-MOST_RUNS).map(({ at, steps, clean, ms, key, inTime }) =>
      ({ at, steps, clean, ms, ...(key && { key }), ...(inTime && { inTime: { kept: inTime.kept, of: inTime.of, tempo: inTime.tempo } }) }))]
  }))
  data.mistakes = Object.fromEntries(entries('mistakes', isMistake))
  data.streaks = Object.fromEntries(entries('streaks', (key, v) => isStreakKey(key) && wholeWithin(0, MOST_STREAK)(v)))
  data.practised = Object.fromEntries(entries('practised', (_, v) => positive(v)))
  data.days = Object.fromEntries(entries('days', (day, v) => isDay(day) && isTimes(v)).slice(-MOST_DAYS))
  data.tests = Object.fromEntries(entries('tests', isTest))
  return { data: data as unknown as Data, newer: typeof version === 'number' && version > VERSION, damaged }
}

// ---- Profiles

/** What belongs to the piano and the room, shared by everyone who plays here. The rest of `Data` belongs to a profile. */
export type Device = Pick<Data, 'keys' | 'lowest' | 'tuningCents' | 'sensitivity'>
type Personal = Omit<Data, keyof Device>

export function split({ keys, lowest, tuningCents, sensitivity, ...personal }: Data): { device: Device; personal: Personal } {
  return { device: { keys, lowest, tuningCents, sensitivity }, personal }
}

export interface Profile {
  name: string
  /** When it was made. Also tells profiles apart in backups, since two people can have the same name. */
  created: number
  data: Personal
}
export const LONGEST_NAME = 30
export const tidyName = (text: string) => text.trim().replace(/\s+/g, ' ').slice(0, LONGEST_NAME).trim()
const isName = (v: unknown): v is string => typeof v === 'string' && v !== '' && tidyName(v) === v
const isTime = within(0, 8.64e15)

export const totalRuns = (data: Pick<Data, 'lessons'>) => Object.values(data.lessons).reduce((sum, l) => sum + l.runs, 0)
/** Nothing has been played, so nothing is lost by replacing it. */
export const isUnused = (data: Personal) => Object.keys(noProgress).every((c) => !Object.keys(data[c as Collection]).length)

export function readProfile(value: unknown): Omit<Reading, 'data'> & { profile: Profile } {
  const { data, newer, damaged } = readData(value)
  const { name, created } = isRecord(value) ? value : {}
  return {
    profile: { name: isName(name) ? name : 'Unnamed', created: isTime(created) ? (created as number) : 0, data: split(data).personal },
    newer, damaged: damaged || !isName(name) || !isTime(created),
  }
}
