/** Reads MusicXML, the format notation programs exchange. Takes a parsed document, so it needs no browser APIs. */
import type { Finding, Piece, PieceNote, PieceStep } from './piece.ts'
import type { KeyName } from './signatures.ts'
import { circleOfFifths, fromMidi, note, pitchName, type Note, type StaffName } from './theory.ts'

/** The little of a DOM element that is used here. */
export interface Xml {
  tagName: string
  children: ArrayLike<Xml>
  textContent: string | null
  getAttribute(name: string): string | null
}
export interface Part { name: string; piece: Piece }
export type Score = { ok: true; parts: Part[] } | { ok: false; message: string }

const MOST_STEPS = 20_000

const all = (parent: Xml | undefined, tag: string) => (parent ? Array.from(parent.children).filter((c) => c.tagName === tag) : [])
const first = (parent: Xml | undefined, ...path: string[]) => path.reduce<Xml | undefined>((at, tag) => all(at, tag)[0], parent)
const textOf = (parent: Xml | undefined, ...path: string[]) => first(parent, ...path)?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
/** NaN when it is missing. */
const numberOf = (parent: Xml | undefined, ...path: string[]) => parseFloat(textOf(parent, ...path))
/** Says so with "…" when a name was too long to keep whole. */
const shorten = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text)
const has = (parent: Xml, tag: string): boolean => Array.from(parent.children).some((c) => c.tagName === tag || has(c, tag))

export const ascii = (n: Note) => pitchName(n).replace('♯', '#').replace('𝄪', '##').replaceAll('♭', 'b') + n.octave

function keyName(fifths: number, minor: boolean): KeyName | null {
  const pair = circleOfFifths.flat().find((k) => k.signature === fifths)
  if (!pair) return null
  return (ascii(minor ? pair.minor : pair.major).replace(/-?\d+$/, '') + (minor ? 'm' : '')) as KeyName
}

/** Every measure of each part. A score is written part by part or, rarely, measure by measure. */
function measuresByPart(root: Xml): Map<string, Xml[]> {
  const found = new Map<string, Xml[]>()
  const add = (id: string | null, measure: Xml) => found.set(id ?? '', [...(found.get(id ?? '') ?? []), measure])
  if (root.tagName === 'score-partwise') for (const part of all(root, 'part')) found.set(part.getAttribute('id') ?? '', all(part, 'measure'))
  else for (const measure of all(root, 'measure')) for (const part of all(measure, 'part')) add(part.getAttribute('id'), part)
  return found
}

export function readScore(root: Xml, fileName = ''): Score {
  if (root.tagName !== 'score-partwise' && root.tagName !== 'score-timewise') return { ok: false, message: "This file isn't MusicXML." }
  const title = shorten(textOf(root, 'work', 'work-title') || textOf(root, 'movement-title') || fileName.replace(/\.(musicxml|xml|mxl)$/i, '').trim() || 'Untitled', 80)
  const names = new Map(all(first(root, 'part-list'), 'score-part').map((p) => [p.getAttribute('id') ?? '', textOf(p, 'part-name')]))
  const parts = [...measuresByPart(root)].flatMap(([id, measures], i): Part[] => {
    const piece = readPart(title, measures)
    return piece ? [{ name: shorten(names.get(id) ?? '', 60) || `Part ${i + 1}`, piece }] : []
  })
  if (!parts.length) return { ok: false, message: 'There are no notes in this file that a piano can play.' }
  if (parts.some((p) => p.piece.steps.length > MOST_STEPS)) return { ok: false, message: 'This piece is too long for the app.' }
  return { ok: true, parts }
}

interface Struck { at: number; end: number; note: Note; staff: string; finger?: number; bar: number }

/** Times are whole numbers, so that voices with different note lengths still line up. This many fit in a quarter note. */
const QUARTER = 10_080

function readPart(title: string, measures: Xml[]): Piece | null {
  const struck: Struck[] = []
  const keys: Piece['keys'] = []
  const clefs: { at: number; staff: string; clef: StaffName | null }[] = []
  const found: Partial<Record<Finding, number>> = {}
  const see = (what: Finding, times = 1) => { found[what] = (found[what] ?? 0) + times }
  /** The note each pitch was last struck as, to add ties to. */
  const latest = new Map<number, Struck>()
  let divisions = 1
  let start = 0

  measures.forEach((measure, bar) => {
    let now = start
    let end = start
    let chordAt = start
    const time = (parent: Xml) => Math.round(((numberOf(parent, 'duration') || 0) * QUARTER) / divisions)
    const move = (by: number) => {
      now = Math.max(start, now + by)
      end = Math.max(end, now)
    }
    for (const item of Array.from(measure.children)) {
      if (item.tagName === 'attributes') {
        divisions = numberOf(item, 'divisions') || divisions
        const key = first(item, 'key')
        if (key) {
          const name = keyName(numberOf(key, 'fifths'), textOf(key, 'mode') === 'minor')
          if (!name) see('key')
          if ((name ?? 'C') !== keys.at(-1)?.key) keys.push({ bar, key: name ?? 'C' })
        }
        for (const c of all(item, 'clef')) {
          const sign = textOf(c, 'sign')
          if (sign !== 'G' && sign !== 'F') see('clef')
          clefs.push({ at: now, staff: c.getAttribute('number') ?? '1', clef: sign === 'G' ? 'treble' : sign === 'F' ? 'bass' : null })
        }
        if (numberOf(item, 'transpose', 'chromatic')) see('transposed')
      } else if (item.tagName === 'backup') move(-time(item))
      else if (item.tagName === 'forward') move(time(item))
      else if (item.tagName === 'barline') {
        if (first(item, 'repeat') || first(item, 'ending')) see('repeats')
      } else if (item.tagName === 'direction') {
        if (has(item, 'segno') || has(item, 'coda')) see('repeats')
      } else if (item.tagName === 'note') {
        // Grace notes take no time of their own.
        const grace = !!first(item, 'grace')
        const at = first(item, 'chord') ? chordAt : now
        const length = grace ? 0 : time(item)
        if (!first(item, 'chord') && !grace) {
          chordAt = now
          move(length)
        }
        if (first(item, 'rest')) continue
        if (grace) see('grace')
        else if (first(item, 'cue') || item.getAttribute('print-object') === 'no') see('small')
        else if (!first(item, 'pitch')) see('unpitched')
        else {
          const pitch = readPitch(first(item, 'pitch')!)
          if (!pitch) {
            see('unpitched')
            continue
          }
          if (pitch.respelled) see('spelling')
          if (first(item, 'notations', 'ornaments')) see('ornaments')
          const before = latest.get(pitch.note.midi)
          if (all(item, 'tie').some((t) => t.getAttribute('type') === 'stop') && before && Math.abs(before.end - at) <= 2) {
            before.end = at + length
            continue
          }
          const finger = numberOf(item, 'notations', 'technical', 'fingering')
          const one: Struck = { at, end: at + length, note: pitch.note, staff: textOf(item, 'staff') || '1', bar, ...([1, 2, 3, 4, 5].includes(finger) && { finger }) }
          struck.push(one)
          latest.set(pitch.note.midi, one)
        }
      }
    }
    start = end
  })
  if (!struck.length) return null

  // Voices are written one after the other, so a clef change is matched to notes by its time and not by where it is in the file.
  const staffOf = ({ at, staff, note: n }: Struck): PieceNote['staff'] =>
    clefs.filter((c) => c.staff === staff && c.at <= at).sort((a, b) => a.at - b.at).at(-1)?.clef ?? (n.midi >= 60 ? 'treble' : 'bass')

  struck.sort((a, b) => a.at - b.at || a.note.midi - b.note.midi || b.end - a.end)
  const steps: PieceStep[] = []
  let down: Struck[] = []
  for (let i = 0; i < struck.length;) {
    const { at, bar } = struck[i]
    const together: Struck[] = []
    // Rounding can move notes that belong together very slightly apart.
    for (; i < struck.length && struck[i].at - at <= 2; i++) if (!together.some((s) => s.note.midi === struck[i].note.midi)) together.push(struck[i])
    together.sort((a, b) => a.note.midi - b.note.midi)
    down = down.filter((s) => s.end > at + 2 && !together.some((t) => t.note.midi === s.note.midi))
    steps.push({
      bar,
      notes: together.map((s) => ({ name: ascii(s.note), staff: staffOf(s), ...(s.finger && { finger: s.finger }) })),
      ...(down.length && { hold: down.map((s) => ascii(s.note)) }),
    })
    down.push(...together)
  }
  const pickup = measures[0].getAttribute('implicit') === 'yes' || measures[0].getAttribute('number') === '0'
  if (keys[0]?.bar !== 0) keys.unshift({ bar: 0, key: 'C' })
  return { title, bars: measures.length, firstBar: pickup ? 0 : 1, keys, steps, found }
}

/** Anything the app can't spell, such as a quarter tone, becomes the nearest piano key. */
function readPitch(pitch: Xml): { note: Note; respelled: boolean } | null {
  const [step, octave, alter] = [textOf(pitch, 'step'), numberOf(pitch, 'octave'), numberOf(pitch, 'alter') || 0]
  if (!/^[A-G]$/.test(step) || !Number.isInteger(octave) || octave < 0 || octave > 9 || Math.abs(alter) > 4) return null
  if (Number.isInteger(alter) && Math.abs(alter) <= 2) return { note: note(step + (alter > 0 ? '#' : 'b').repeat(Math.abs(alter)) + octave), respelled: false }
  return { note: fromMidi(note(step + octave).midi + Math.round(alter), alter < 0), respelled: true }
}
