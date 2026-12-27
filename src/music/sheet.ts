/** Music the player brought in as it is written, with its rhythm, to be read at a tempo without listening. No browser APIs here. */
import type { Range } from '../piano.ts'
import type { Clef, Step } from './lessons.ts'
import type { Piece } from './piece.ts'
import { signature, type KeyName } from './signatures.ts'
import { note, pitchName, position, type Note, type StaffName } from './theory.ts'

/** Saved times are whole numbers, so that voices with different note lengths still line up. This many fit in a quarter note. */
export const QUARTER = 10_080
/** Beats in a bar, and the note that gets one. */
export type Time = readonly [number, number]
export const dotted = (dots: number) => 'd'.repeat(Math.min(2, dots))

/** A note, chord or rest as it is saved. */
export interface Mark {
  at: number
  lasts: number
  /** What is written, as VexFlow names it, such as "8" or "qd". A triplet lasts less than it looks. */
  length: string
  staff: StaffName
  /** The voice it belongs to. */
  line: string
  /** Empty for a rest. */
  notes: { name: string; finger?: number;
    /** Continues a note struck earlier. */
    tied?: true
    /** Is continued by a later one. */
    tie?: true }[]
  /** Notes with the same number are joined. */
  beam?: number
  tuplet?: { id: number; count: number }
  /** A rest for the whole bar, written in its middle. */
  whole?: true
}
export interface Writing {
  bars: { at: number; lasts: number; time: Time }[]
  marks: Mark[]
  /** Quarter notes in a minute, from the start of a bar. */
  tempos: { bar: number; quarter: number }[]
}

const isCompound = ([beats, unit]: Time) => unit >= 8 && beats >= 6 && beats % 3 === 0
/** How long one beat is, in quarter notes. In 6/8 and the like it is a dotted note. */
export const beatOf = (time: Time) => (4 / time[1]) * (isCompound(time) ? 3 : 1)
const beatsIn = (time: Time) => time[0] / (isCompound(time) ? 3 : 1)

const isShort = (length: string) => parseInt(length, 10) >= 8
/** Joins short notes in the same beat, for files that leave that out. */
export function beamed(marks: Mark[], bars: Writing['bars']): Mark[] {
  const last = new Map<string, { beat: string; mark: Mark }>()
  let groups = 0
  let bar = 0
  for (const mark of [...marks].sort((a, b) => a.at - b.at)) {
    while (bar + 1 < bars.length && mark.at >= bars[bar + 1].at) bar++
    const line = `${mark.line} ${mark.staff}`
    if (!mark.notes.length || !isShort(mark.length)) {
      last.delete(line)
      continue
    }
    const [, unit] = bars[bar].time
    const beat = `${bar} ${Math.floor((mark.at - bars[bar].at) / (Math.max(unit === 8 ? 1.5 : 1, beatOf(bars[bar].time)) * QUARTER))}`
    const before = last.get(line)
    if (before?.beat === beat) mark.beam = before.mark.beam ??= ++groups
    last.set(line, { beat, mark })
  }
  return marks
}

export interface SheetNote { note: Note; accidental: boolean; tied?: true; tie?: true }
/** A note, chord or rest to draw. Times are in quarter notes from the first bar that is played. */
export interface SheetMark extends Pick<Mark, 'length' | 'staff' | 'line' | 'beam' | 'tuplet' | 'whole'> {
  at: number
  lasts: number
  notes: SheetNote[]
  /** 1 is up. */
  stem: 1 | -1
  /** Shares its staff with another voice in this bar. */
  shares: boolean
}
export interface SheetBar { number: number; at: number; lasts: number; time: Time;
  /** The time signature is new here. */
  newTime: boolean; marks: SheetMark[] }
export interface Sheet {
  clef: Clef
  key: KeyName
  bars: SheetBar[]
  /** The whole length, in quarter notes. */
  total: number
  /** The notes struck together, and when, for the keys on the screen. */
  steps: Step[]
  stepsAt: number[]
  /** Quarter notes in one beat of the first bar. The tempo counts these all the way through. */
  beat: number
  /** The tempo written in the music, in the same beats. */
  marked?: number
  /** It goes on to the end of the piece. */
  ends: boolean
  /** Notes left out because the player's piano doesn't have them. */
  offKeyboard: number
}

/** The staff position of each middle line. */
const MIDDLE = { treble: 34, bass: 22 }

/** Some bars of a piece, from `from` to `to` counted from 0. Null when they have nothing to play, or their rhythm wasn't kept. */
export function sheetOf(piece: Piece, range: Range, from = 0, to = piece.bars - 1): Sheet | null {
  const { written } = piece
  const chosen = written?.bars.slice(from, to + 1) ?? []
  if (!written || !chosen.length) return null
  const start = chosen[0].at
  const end = chosen.at(-1)!.at + chosen.at(-1)!.lasts
  const key = piece.keys.filter((k) => k.bar <= from).at(-1)!.key
  let offKeyboard = 0
  let last = -Infinity
  const marks = written.marks.filter((m) => m.at >= start && m.at < end).sort((a, b) => a.at - b.at).map((m) => {
    const notes = m.notes.map((n) => ({ ...n, note: note(n.name) })).filter(({ note: { midi }, tied }) => {
      const has = midi >= range.low && midi <= range.high
      if (!has && !tied) offKeyboard++
      return has
    })
    // Rounding can move notes that belong together very slightly apart.
    if (m.at - last > 2) last = m.at
    return { ...m, at: last, notes }
  })
  const staves = new Set(marks.flatMap((m) => (m.notes.length ? [m.staff] : [])))
  if (!staves.size) return null
  const clef: Clef = staves.size > 1 ? 'grand' : [...staves][0]

  /** How each line and space was last altered in the bar before and in this one, on each staff. */
  let before = new Map<string, number>()
  let now = new Map<string, number>()
  let next = 0
  const bars = chosen.map((bar, i): SheetBar => {
    before = now
    now = new Map()
    const here: typeof marks = []
    while (next < marks.length && (marks[next].at < bar.at + bar.lasts || i === chosen.length - 1)) here.push(marks[next++])
    const inBar = [...staves].flatMap((staff): SheetMark[] => {
      const on = here.filter((m) => m.staff === staff)
      if (!on.length) return [{ at: (bar.at - start) / QUARTER, lasts: bar.lasts / QUARTER, length: 'w', staff, line: '', notes: [], stem: 1, shares: false, whole: true }]
      const lines = linesByHeight(on)
      /** By the number of the beam, or the note itself. */
      const stems = new Map<unknown, 1 | -1>()
      for (const m of on) {
        if (m.beam && stems.has(m.beam)) continue
        const notes = (m.beam ? on.filter((o) => o.beam === m.beam) : [m]).flatMap((o) => o.notes.map((n) => position(n.note)))
        const [low, high] = [Math.min(...notes), Math.max(...notes)]
        // Voices that share a staff point away from each other. Otherwise the note farthest from the middle decides.
        stems.set(m.beam ?? m, lines.length > 1 ? (m.line === lines[0] ? 1 : -1) : high - MIDDLE[staff] >= MIDDLE[staff] - low ? -1 : 1)
      }
      return on.map(({ at, lasts, length, line, beam, tuplet, whole, notes }, k) => ({
        at: (at - start) / QUARTER, lasts: lasts / QUARTER, length, staff, line, stem: stems.get(beam ?? on[k])!, shares: lines.length > 1,
        notes: notes.map(({ note: n, tied, tie }) => {
          const place = `${staff} ${position(n)}`
          const plain = signature[key][n.letter] ?? 0
          // One that changed in the bar before is written again, as a reminder.
          const shown = now.get(place) ?? (before.has(place) && before.get(place) !== n.alter ? NaN : plain)
          if (tied && at > start) return { note: n, accidental: false, tied, ...(tie && { tie }) }
          now.set(place, n.alter)
          return { note: n, accidental: shown !== n.alter, ...(tied && { tied }), ...(tie && { tie }) }
        }),
        ...(beam && notes.length && { beam }), ...(tuplet && { tuplet }), ...(whole && !notes.length && { whole }),
      }))
    })
    const [beats, unit] = i ? chosen[i - 1].time : bar.time
    return { number: from + i + piece.firstBar, at: (bar.at - start) / QUARTER, lasts: bar.lasts / QUARTER, time: bar.time, newTime: beats !== bar.time[0] || unit !== bar.time[1], marks: inBar }
  }).filter((b) => b.lasts > 0)

  const struck = new Map<number, { note: Note; staff: StaffName; finger?: number }[]>()
  for (const m of marks) for (const n of m.notes) {
    if (n.tied) continue
    const together = struck.get(m.at) ?? []
    if (!together.some((o) => o.note.midi === n.note.midi)) together.push({ note: n.note, staff: m.staff, finger: n.finger })
    struck.set(m.at, together)
  }
  const times = [...struck.keys()].sort((a, b) => a - b)
  const beat = beatOf(chosen[0].time)
  const quarter = written.tempos.filter((t) => t.bar <= from).at(-1)?.quarter
  return {
    clef, key, bars, total: (end - start) / QUARTER, beat, ends: to >= piece.bars - 1, offKeyboard,
    steps: times.map((t) => {
      const all = struck.get(t)!.sort((a, b) => a.note.midi - b.note.midi)
      return { notes: all.map((n) => n.note), staves: all.map((n) => n.staff), ...(all.every((n) => n.finger) && { fingers: all.map((n) => n.finger!) }) }
    }),
    stepsAt: times.map((t) => (t - start) / QUARTER),
    ...(quarter && { marked: Math.round(quarter / beat) }),
  }
}

/** The voices with notes, the highest first. */
function linesByHeight(marks: { line: string; notes: { note: Note }[] }[]): string[] {
  const heights = new Map<string, number[]>()
  for (const { line, notes } of marks) if (notes.length) heights.set(line, [...(heights.get(line) ?? []), ...notes.map((n) => position(n.note))])
  const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length
  return [...heights].sort(([, a], [, b]) => mean(b) - mean(a)).map(([line]) => line)
}

/** A beat to count, in quarter notes from the first bar that is played. */
export interface Pulse { at: number; /** From 0. */ inBar: number }
/** The beats from one bar to the end. */
export function pulsesFrom(bars: SheetBar[], first: number): Pulse[] {
  return bars.slice(first).flatMap((bar) => {
    const beat = beatOf(bar.time)
    // A short bar before the first full one is counted as the end of a bar.
    const missing = bar.number === 0 ? Math.max(0, Math.round((beatsIn(bar.time) * beat - bar.lasts) / beat)) : 0
    return Array.from({ length: Math.ceil(bar.lasts / beat - 0.01) }, (_, i) => ({ at: bar.at + i * beat, inBar: i + missing }))
  })
}
/** The beats to count before a bar: at least three, and whole bars, so that the count leads into it. */
export function countIn(bar: SheetBar): Pulse[] {
  const [beat, beats] = [beatOf(bar.time), beatsIn(bar.time)]
  const first = pulsesFrom([bar], 0)[0]?.inBar ?? 0
  const count = Math.ceil(3 / beats) * beats + first
  return Array.from({ length: count }, (_, i) => ({ at: bar.at + (i - count) * beat, inBar: i % beats }))
}
/**
 * A steady tick that falls on all of these beats, in quarter notes. Files can hold bars of any length, so a beat may be moved, but by too
 * little to hear.
 */
export function tickOf(pulses: Pulse[]): number {
  const FINEST = 1 / 12
  const steps = pulses.map((p) => Math.round((p.at - pulses[0].at) / FINEST))
  const common = steps.reduce((a, b) => { while (b) [a, b] = [b, a % b]; return a }, 0)
  return (common || 12) * FINEST
}

/** Where each moment goes from left to right, in staff units. */
export interface Spacing {
  x: (quarters: number) => number
  /** From each bar line to the first note of its bar. */
  before: number[]
  /** For one quarter note, in most places. */
  perQuarter: number
}
const SLOWEST = 46
const FASTEST = 80
/** Room for a time signature that changes. */
export const NEW_TIME = 30

/**
 * The music moves at one speed as far as it can. Only where notes would touch does it get more room, and so move faster. `names` are the
 * names of notes above the staff, which need more room.
 */
export function space({ bars, total, steps, stepsAt }: Sheet, names: boolean): Spacing {
  const marks = bars.flatMap((b) => b.marks.filter((m) => !m.whole))
  const onsets = [...new Set([0, ...bars.map((b) => b.at), ...marks.map((m) => m.at), total])].sort((a, b) => a - b)
  /** The room the notes at one moment take to their left and right. */
  const left = new Map<number, number>()
  const right = new Map<number, number>()
  for (const m of marks) {
    const signs = m.notes.filter((n) => n.accidental).length
    left.set(m.at, Math.max(left.get(m.at) ?? 0, 7 + Math.min(3, signs) * 11))
    right.set(m.at, Math.max(right.get(m.at) ?? 0, 9 + (m.length.endsWith('d') ? 7 : 0) + (m.shares ? 5 : 0) + (isShort(m.length) && !m.beam && m.stem > 0 && m.notes.length ? 6 : 0)))
  }
  const before = bars.map((b) => (left.get(b.at) ?? 7) + 9 + (b.newTime ? NEW_TIME : 0))
  const barAt = new Map(bars.map((b, i) => [b.at, before[i]]))
  /** The width of the names, which are centred on their notes. */
  const wide = new Map(names ? stepsAt.map((at, i) => [at, steps[i].notes.reduce((sum, n) => sum + pitchName(n).length * 6.5 + 3, 9)]) : [])
  const needs = onsets.slice(1).map((to, i) => {
    const from = onsets[i]
    return Math.max((right.get(from) ?? 9) + (barAt.has(to) ? barAt.get(to)! + 6 : (left.get(to) ?? 7) + 3), ((wide.get(from) ?? 0) + (wide.get(to) ?? 0)) / 2)
  })
  const speeds = needs.map((need, i) => need / (onsets[i + 1] - onsets[i])).sort((a, b) => a - b)
  const perQuarter = Math.min(FASTEST, Math.max(SLOWEST, speeds[Math.floor(speeds.length * 0.75)] ?? SLOWEST))
  const xs = [0]
  needs.forEach((need, i) => xs.push(xs[i] + Math.max(need, (onsets[i + 1] - onsets[i]) * perQuarter)))
  return {
    before, perQuarter,
    x: (q) => {
      if (q <= 0) return q * perQuarter
      if (q >= total) return xs.at(-1)! + (q - total) * perQuarter
      let [low, high] = [0, onsets.length - 1]
      while (high - low > 1) {
        const middle = (low + high) >> 1
        if (onsets[middle] <= q) low = middle
        else high = middle
      }
      return xs[low] + ((q - onsets[low]) / (onsets[high] - onsets[low])) * (xs[high] - xs[low])
    },
  }
}
/** The names to write above notes struck together. */
export const nameOf = ({ notes }: Step) => notes.map(pitchName).join(' ')

/** How far notes with their stems and tuplet numbers reach above and below the staves they are on, in staff positions. */
export function reach({ bars, clef }: Sheet): { high: number; low: number } {
  const STEM = 7
  const [top, bottom]: StaffName[] = [clef === 'bass' ? 'bass' : 'treble', clef === 'treble' ? 'treble' : 'bass']
  const ends = (staff: StaffName, up: 1 | -1) => bars.flatMap((b) => b.marks.filter((m) => m.staff === staff && m.notes.length).map((m) => {
    const at = m.notes.map((n) => position(n.note) * up)
    return (Math.max(...at) + (m.stem === up ? STEM + (m.tuplet ? 3 : 0) : 0)) * up
  }))
  return { high: Math.max(...ends(top, 1), 0), low: Math.min(...ends(bottom, -1), 99) }
}
