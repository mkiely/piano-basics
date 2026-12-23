/** What the app saves, and how to check it. No browser APIs here. */
import { isBlack } from './music/theory.ts'
import { SIZES } from './piano.ts'

export const THEMES = { device: 'Match device', light: 'Light', dark: 'Dark', paper: 'Warm paper', contrast: 'High contrast' }
export type Theme = keyof typeof THEMES

export const TEMPO = { min: 30, max: 240 }
export const MAX_BEATS = 8

export interface Data {
  theme: Theme
  length: number
  showNames: boolean
  /** Keep the keyboard strip open, showing the key for every note. */
  keysOpen: boolean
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
}

/**
 * Version of the saved data. Data from before versions existed counts as 0 and has the same shape as 1.
 * Raise it, and convert older data at the top of `readData`, when a saved value changes meaning.
 * A new setting only needs a default and a check.
 */
export const VERSION = 1

export const defaults: Data = {
  theme: 'device', length: 20, showNames: false, keysOpen: false, tuningCents: 0, sensitivity: 'normal',
  keys: 88, lowest: 21, metronomeOn: false, tempo: 72, beatsPerBar: 4, accent: true, clickSound: true, lessons: {}, misses: {},
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isBoolean = (v: unknown) => typeof v === 'boolean'
const within = (low: number, high: number) => (v: unknown) => typeof v === 'number' && v >= low && v <= high
const wholeWithin = (low: number, high: number) => (v: unknown) => Number.isInteger(v) && within(low, high)(v)
const count = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0

const settings: { [K in Exclude<keyof Data, 'lessons' | 'misses'>]: (v: unknown) => boolean } = {
  theme: (v) => typeof v === 'string' && Object.hasOwn(THEMES, v),
  length: (v) => v === 10 || v === 20 || v === 40,
  showNames: isBoolean,
  keysOpen: isBoolean,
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
  const entries = (name: 'lessons' | 'misses', valid: (key: string, v: unknown) => boolean) => {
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
  return { data: data as unknown as Data, newer: typeof version === 'number' && version > VERSION, damaged }
}
