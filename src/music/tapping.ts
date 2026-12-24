/** Rhythms to tap on one key, and how the taps are marked. No browser APIs here. */
import { fraction, type Length } from './rhythm.ts'

export interface RhythmKind {
  id: string
  name: string
  blurb: string
  beatsPerBar: number
  /** Bars to choose from. */
  bars: Length[][]
  /** Bars that sound like an ending. */
  endings: Length[][]
  /** Every rhythm has at least one of these, since it is what the kind is for. */
  shows: Length[]
}
export const rhythmKinds: RhythmKind[] = [
  {
    id: 'long', name: 'Quarters, halves and wholes', blurb: 'Notes of 1, 2 and 4 beats, four beats in each bar', beatsPerBar: 4,
    bars: [['q', 'q', 'q', 'q'], ['h', 'q', 'q'], ['q', 'q', 'h'], ['h', 'h'], ['w']],
    endings: [['w'], ['h', 'h'], ['q', 'q', 'h']], shows: ['h', 'w'],
  },
  {
    id: 'rests', name: 'Rests, in threes', blurb: 'Three beats in each bar, some of them silent', beatsPerBar: 3,
    bars: [['q', 'q', 'q'], ['h', 'q'], ['q', 'q', 'qr'], ['q', 'qr', 'q'], ['qr', 'q', 'q'], ['h', 'qr']],
    endings: [['hd'], ['h', 'qr'], ['q', 'qr', 'qr']], shows: ['qr'],
  },
  {
    id: 'eighths', name: 'Eighth notes', blurb: 'Two notes to a beat, mixed with longer ones', beatsPerBar: 4,
    bars: [['q', 'q', '8', '8', 'q'], ['8', '8', 'q', 'q', 'q'], ['8', '8', '8', '8', 'h'], ['q', '8', '8', 'h'], ['h', '8', '8', 'q'], ['8', '8', 'q', '8', '8', 'q'], ['q', '8', '8', 'qr', 'q']],
    endings: [['q', 'q', 'h'], ['8', '8', 'q', 'h'], ['w']], shows: ['8'],
  },
]
export const BARS = 4
/** The fastest that the listener has been tested at with eighth notes. */
export const FASTEST_TAPS = 120

export function makeRhythm({ bars, endings, shows }: RhythmKind, random: () => number): Length[][] {
  const pick = <T>(from: T[]) => from[Math.floor(random() * from.length)]
  for (;;) {
    const made: Length[][] = []
    // Start on a note, so that the count-in leads to something. The same bar twice running teaches little.
    while (made.length < BARS - 1) made.push(pick(bars.filter((b) => b !== made.at(-1) && (made.length > 0 || !b[0].endsWith('r')))))
    if (made.some((b) => b.some((l) => shows.includes(l)))) return [...made, pick(endings)]
  }
}

/** When each note is struck, in beats from the start. Rests are left out. */
export function strikes(bars: Length[][]): number[] {
  let at = 0
  return bars.flat().flatMap((length) => {
    const start = at
    at += fraction(length) * 4
    return length.endsWith('r') ? [] : [start]
  })
}

// ---- Marking

export type Mark = 'good' | 'early' | 'late' | 'missed'
/** Seconds from the beat that still count as in time. Generous, until it has been tried with real players. */
export const IN_TIME = 0.1
/** Seconds from the beat that a tap can be and still belong to a note. Less where notes are close together. */
export const REACH = 0.25

/** `marks` has a gap for each note still to come. */
export interface Judged { marks: (Mark | undefined)[]; extra: number }

/** Match taps to notes. All times are in seconds, and nothing after `now` has been heard yet. */
export function judge(due: number[], taps: number[], now: number): Judged {
  const marks: (Mark | undefined)[] = due.map(() => undefined)
  let extra = 0
  for (const tap of taps) {
    const i = due.reduce((best, d, n) => (Math.abs(d - tap) < Math.abs(due[best] - tap) ? n : best), 0)
    const off = tap - due[i]
    if (Math.abs(off) <= REACH && !marks[i]) marks[i] = Math.abs(off) <= IN_TIME ? 'good' : off < 0 ? 'early' : 'late'
    // Trying the key during the count-in is no mistake.
    else if (tap > due[0] - REACH) extra++
  }
  due.forEach((d, i) => { if (!marks[i] && now > Math.min(d + REACH, i + 1 < due.length ? (d + due[i + 1]) / 2 : Infinity)) marks[i] = 'missed' })
  return { marks, extra }
}

/** What happened, for the player. */
export function describeJudged({ marks, extra }: Judged): string {
  const count = (mark: Mark) => marks.filter((m) => m === mark).length
  const good = count('good')
  if (good === marks.length && !extra) return `All ${good} in time!`
  const rest = [...(['early', 'late', 'missed'] as const).map((m) => [count(m), m] as const), [extra, 'extra'] as const].filter(([n]) => n)
  return `${good} of ${marks.length} in time. ${rest.map(([n, what]) => `${n} ${what}`).join(', ')}.`
}

// ---- The device's delay

/** How early or late a tap can be, in seconds, while the delay is being learned. Bluetooth speakers add a lot. */
const EARLIEST = -0.2
const LATEST = 0.6
export const isDelay = (v: unknown): v is number => typeof v === 'number' && v >= EARLIEST && v <= LATEST

/**
 * How long after each beat its tap is usually heard, or null if the taps don't agree. Beats must be a second or so apart.
 * It covers the speaker, the microphone and the player's own habit of tapping a little early.
 */
export function typicalDelay(beats: number[], taps: number[]): number | null {
  const off = beats.flatMap((b) => taps.map((t) => t - b).find(isDelay) ?? []).sort((a, b) => a - b)
  if (off.length < beats.length * 0.75) return null
  const middle = off[off.length >> 1]
  const near = off.filter((o) => Math.abs(o - middle) <= 0.07)
  return near.length >= beats.length * 0.6 ? middle : null
}
