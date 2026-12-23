/** What the app saves, and how to check it. No browser APIs here. */
import { isBlack } from './music/theory.ts'
import { isKeyName, SIGHT_KEYS, type KeyName } from './music/signatures.ts'
import { SIZES } from './piano.ts'
import { FORGET_AFTER, isMistakeKey, isNoteCode, MOST_RUNS, type Mistakes, type Run } from './progress.ts'

export const THEMES = { device: 'Match device', light: 'Light', dark: 'Dark', paper: 'Warm paper', contrast: 'High contrast' }
export type Theme = keyof typeof THEMES

export const TEMPO = { min: 30, max: 240 }
export const MAX_BEATS = 8

export interface Data {
  theme: Theme
  length: number
  showNames: boolean
  /** Label a few lines and spaces on the staff, to count the other notes from. */
  showReferences: boolean
  /** Mark the notes the player keeps missing. */
  markRepeats: boolean
  /** Keep the keyboard strip open, showing the key for every note. */
  keysOpen: boolean
  /** Show the usual finger on each lit key, in lessons that have one. */
  showFingers: boolean
  /** The key for sight reading, or a different one each time. */
  sightKey: KeyName | 'any'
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
}

/**
 * Version of the saved data. Data from before versions existed counts as 0 and has the same shape as 1.
 * 2 added `history` and `mistakes`. 3 added `key` to runs.
 * Raise it, and convert older data at the top of `readData`, when a saved value changes meaning.
 * A new setting only needs a default and a check. Raise it for new history too, as 2 did: an older copy of the app that is
 * still open leaves out what it doesn't know, and would save without it.
 */
export const VERSION = 3

export const defaults: Data = {
  theme: 'device', length: 20, showNames: false, showReferences: false, markRepeats: true, keysOpen: false, showFingers: false, sightKey: 'any', tuningCents: 0, sensitivity: 'normal',
  keys: 88, lowest: 21, metronomeOn: false, tempo: 72, beatsPerBar: 4, accent: true, clickSound: true, lessons: {}, misses: {}, history: {}, mistakes: {},
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isBoolean = (v: unknown) => typeof v === 'boolean'
const within = (low: number, high: number) => (v: unknown) => typeof v === 'number' && v >= low && v <= high
const wholeWithin = (low: number, high: number) => (v: unknown) => Number.isInteger(v) && within(low, high)(v)
const count = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0

type Collection = 'lessons' | 'misses' | 'history' | 'mistakes'
const settings: { [K in Exclude<keyof Data, Collection>]: (v: unknown) => boolean } = {
  theme: (v) => typeof v === 'string' && Object.hasOwn(THEMES, v),
  length: (v) => v === 10 || v === 20 || v === 40,
  showNames: isBoolean,
  showReferences: isBoolean,
  markRepeats: isBoolean,
  keysOpen: isBoolean,
  showFingers: isBoolean,
  sightKey: (v) => v === 'any' || SIGHT_KEYS.some((k) => k === v),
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
const isRun = (v: unknown): v is Run => isRecord(v) && within(0, 8.64e15)(v.at) && positive(v.steps) && wholeWithin(0, v.steps as number)(v.clean)
  && (v.ms === null || count(v.ms)) && (v.key === undefined || isKeyName(v.key))
const isPlayed = ([name, v]: [string, unknown]) => isNoteCode(name) && isRecord(v) && positive(v.times) && positive(v.runs)
const isMistake = (key: string, v: unknown) => isMistakeKey(key) && isRecord(v) && positive(v.missed) && positive(v.runs)
  && wholeWithin(0, FORGET_AFTER - 1)(v.streak) && (v.label === undefined || typeof v.label === 'string')
  && Array.isArray(v.lessons) && v.lessons.every((l) => typeof l === 'string') && isRecord(v.played) && Object.entries(v.played).every(isPlayed)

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
    return [id, good.slice(-MOST_RUNS).map(({ at, steps, clean, ms, key }) => ({ at, steps, clean, ms, ...(key && { key }) }))]
  }))
  data.mistakes = Object.fromEntries(entries('mistakes', isMistake))
  return { data: data as unknown as Data, newer: typeof version === 'number' && version > VERSION, damaged }
}
