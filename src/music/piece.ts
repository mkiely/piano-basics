/** Music the player brought in, and how it becomes an exercise. No browser APIs here. */
import type { Range } from '../piano.ts'
import { MASKED, type Clef, type Exercise, type Step } from './lessons.ts'
import { plural } from '../words.ts'
import type { Writing } from './sheet.ts'
import type { KeyName } from './signatures.ts'
import { note, type StaffName } from './theory.ts'

export interface PieceNote {
  /** Such as "F#4". */
  name: string
  /** The staff with the clef it was written in, so a left hand written in the treble clef is on the treble staff. */
  staff: StaffName
  finger?: number
}
/** Notes that start together. */
export interface PieceStep {
  /** Counted from 0. */
  bar: number
  notes: PieceNote[]
  /** Longer notes struck earlier that are still down. */
  hold?: string[]
}
/** What the file had that isn't in the steps, or was changed. */
export type Finding = 'grace' | 'small' | 'unpitched' | 'ornaments' | 'repeats' | 'clef' | 'transposed' | 'key' | 'spelling'
export interface Piece {
  title: string
  bars: number
  /** The number of the first bar: 0 when it is a short one before the first full bar. */
  firstBar: 0 | 1
  /** Each key and the bar it starts in. There is always one for bar 0. */
  keys: { bar: number; key: KeyName }[]
  steps: PieceStep[]
  /** How often each was found. */
  found: Partial<Record<Finding, number>>
  /** The rhythm as it is written. Music opened before the app kept it has none. */
  written?: Writing
}

/** The notes the detector is tested on: C2 to C6. */
const HEARD: Range = { low: 36, high: 84 }

interface Prepared {
  /** Null when nothing is left to play. */
  music: { clef: Clef; exercise: Exercise } | null
  /** Notes that aren't on the player's keyboard, and those the app can't hear reliably. Neither are drawn. */
  offKeyboard: number
  outOfRange: number
  /** Steps with a note that is drawn but not checked. */
  partly: number
  /** The key changes after the first of these bars. */
  keyChanges: boolean
}

/**
 * Some bars of a piece, from `from` to `to` counted from 0. An upper note on an overtone of a lower one, such as its octave, can't be
 * confirmed by ear, so only the lower one is checked.
 */
export function prepare(piece: Piece, range: Range, from = 0, to = piece.bars - 1): Prepared {
  const made: Prepared = { music: null, offKeyboard: 0, outOfRange: 0, partly: 0, keyChanges: piece.keys.some((k) => k.bar > from && k.bar <= to) }
  const onKeyboard = (midi: number) => midi >= range.low && midi <= range.high
  const heard = (midi: number) => midi >= HEARD.low && midi <= HEARD.high
  let bar = -1
  const steps = piece.steps.filter((s) => s.bar >= from && s.bar <= to).flatMap((s): Step[] => {
    const kept = s.notes.map((n) => ({ ...n, note: note(n.name) })).filter(({ note: { midi } }) => {
      if (!onKeyboard(midi)) made.offKeyboard++
      else if (!heard(midi)) made.outOfRange++
      return onKeyboard(midi) && heard(midi)
    })
    if (!kept.length) return []
    const notes = kept.map((k) => k.note)
    const unchecked = notes.filter((n) => notes.some((low) => MASKED.has(n.midi - low.midi)))
    if (unchecked.length) made.partly++
    const hold = s.hold?.map(note).filter((n) => onKeyboard(n.midi) && heard(n.midi))
    const newBar = s.bar !== bar
    bar = s.bar
    return [{
      notes, staves: kept.map((k) => k.staff),
      ...(unchecked.length && { unchecked }), ...(hold?.length && { hold }),
      ...(newBar && { bar: s.bar + piece.firstBar }),
      // The keyboard shows one finger for each note, so some without wouldn't line up.
      ...(kept.every((k) => k.finger) && { fingers: kept.map((k) => k.finger!) }),
    }]
  })
  if (!steps.length) return made
  const staves = new Set(steps.flatMap((s) => s.staves!))
  made.music = {
    clef: staves.size > 1 ? 'grand' : [...staves][0],
    exercise: { key: piece.keys.filter((k) => k.bar <= from).at(-1)!.key, steps },
  }
  return made
}

/** As many bars again after these, or null at the end of the piece. */
export const barsAfter = ({ bars }: Piece, from: number, to: number) =>
  (to + 1 < bars ? { from: to + 1, to: Math.min(bars - 1, to + 1 + to - from) } : null)

/** What the player should know before playing, in full sentences. The most important first. */
export function describeLimits(piece: Piece, { partly, offKeyboard, outOfRange, keyChanges }: Prepared): string[] {
  const { found } = piece
  const isAre = (n: number) => (n === 1 ? 'is' : 'are')
  const lines = [
    partly && `In ${plural(partly, 'place')}, only the lower notes are checked. The microphone can't tell an octave, and a few other wide gaps, from the lower note alone. Play every note you see anyway.`,
    offKeyboard && `${plural(offKeyboard, 'note')} ${isAre(offKeyboard)} left out because your piano doesn't have ${offKeyboard === 1 ? 'that key' : 'those keys'}.`,
    outOfRange && `${plural(outOfRange, 'note')} below C2 or above C6 ${isAre(outOfRange)} left out, because the app can't hear ${outOfRange === 1 ? 'it' : 'them'} reliably.`,
    `Rhythm isn't shown or checked. The music waits for each note, so keep the piece beside you for note lengths, speed and loudness${piece.written ? ', or play it without listening to see the rhythm' : ''}.`,
    keyChanges && 'The key changes in these bars. The first key signature stays, and later notes have their own sharps, flats and naturals.',
    found.repeats && "Repeats aren't followed. Every bar is here once, in the order it is written, including both endings.",
    found.grace && `${plural(found.grace, 'grace note')} ${isAre(found.grace)} left out.`,
    found.ornaments && 'Trills and other ornaments are left out. Only the main note is there.',
    found.small && `${plural(found.small, 'cue or hidden note')} ${isAre(found.small)} left out.`,
    found.unpitched && `${plural(found.unpitched, 'note')} with no pitch, such as drums, ${isAre(found.unpitched)} left out.`,
    found.clef && 'Part of this uses a clef the app doesn\'t have. Those notes are on the treble or bass staff instead.',
    found.key && 'A key signature couldn\'t be read, so its sharps and flats are written beside the notes.',
    found.spelling && `${plural(found.spelling, 'note')} between two keys, or with an unusual sharp or flat, ${isAre(found.spelling)} written as the nearest key.`,
    found.transposed && 'This part is for an instrument that sounds higher or lower than it is written. The notes are as written.',
  ]
  return lines.filter((l): l is string => !!l)
}
