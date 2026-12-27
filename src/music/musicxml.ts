/** Reads MusicXML, the format notation programs exchange. Takes a parsed document, so it needs no browser APIs. */
import type { Finding, Piece, PieceNote, PieceStep } from './piece.ts'
import { beamed, dotted, QUARTER, type Mark, type Time, type Writing } from './sheet.ts'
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

/** The names of note lengths here and in VexFlow. */
const TYPES: Record<string, string> = { long: 'w', breve: '1/2', whole: 'w', half: 'h', quarter: 'q', eighth: '8', '16th': '16', '32nd': '32', '64th': '64', '128th': '128' }
const LASTS: [string, number][] = [['w', 4], ['h', 2], ['q', 1], ['8', 1 / 2], ['16', 1 / 4], ['32', 1 / 8], ['64', 1 / 16]]
/** What to write for a note whose length isn't named in the file. */
function lengthOf(ticks: number): string {
  const quarters = ticks / QUARTER
  for (const by of [1, 1.5, 1.75, 2 / 3])
    for (const [length, lasts] of LASTS) if (Math.abs(lasts * by - quarters) < 0.001) return length + dotted(by === 1.5 ? 1 : by === 1.75 ? 2 : 0)
  return (LASTS.find(([, lasts]) => lasts <= quarters) ?? LASTS.at(-1)!)[0]
}

/** A note, chord or rest as the file writes it. Its notes are put on a staff once every clef is known. */
interface Raw extends Omit<Mark, 'staff' | 'notes'> { staff: string; notes: { struck: Struck; finger?: number; tied?: true; tie?: true }[] }

function readPart(title: string, measures: Xml[]): Piece | null {
  const struck: Struck[] = []
  const keys: Piece['keys'] = []
  const clefs: { at: number; staff: string; clef: StaffName | null }[] = []
  const found: Partial<Record<Finding, number>> = {}
  const see = (what: Finding, times = 1) => { found[what] = (found[what] ?? 0) + times }
  /** The note each pitch was last struck as, to add ties to. */
  const latest = new Map<number, Struck>()
  /** The same for what is written, where a tied note is written again. */
  const lastWritten = new Map<number, Raw['notes'][number]>()
  const raws: Raw[] = []
  const bars: Writing['bars'] = []
  const tempos: Writing['tempos'] = []
  let meter: Time = [4, 4]
  /** Numbers the groups of notes joined by a beam or a tuplet. */
  let groups = 0
  let hasBeams = false
  let divisions = 1
  let start = 0

  measures.forEach((measure, bar) => {
    let now = start
    let end = start
    let chordAt = start
    const rawsBefore = raws.length
    /** What a note that belongs to a chord is added to. */
    let chord: Raw | undefined
    /** The beam and the tuplet each voice is in. */
    const beams = new Map<string, number>()
    const tuplets = new Map<string, { id: number; count: number }>()
    const tempo = (quarter: number) => { if (quarter >= 10 && quarter <= 600 && tempos.at(-1)?.bar !== bar) tempos.push({ bar, quarter }) }
    const write = (item: Xml, at: number, lasts: number): Raw => {
      const staff = textOf(item, 'staff') || '1'
      const line = `${staff} ${textOf(item, 'voice') || '1'}`
      const type = TYPES[textOf(item, 'type')]
      const beam = all(item, 'beam').find((b) => (b.getAttribute('number') ?? '1') === '1')?.textContent?.trim()
      if (beam) hasBeams = true
      if (beam === 'begin') beams.set(line, ++groups)
      const joined = beam && beam !== 'forward hook' && beam !== 'backward hook' ? beams.get(line) : undefined
      if (beam === 'end') beams.delete(line)
      // Only the outer of two tuplets, one inside the other.
      const ends = (kind: string) => all(item, 'notations').flatMap((n) => all(n, 'tuplet')).some((t) => t.getAttribute('type') === kind && (t.getAttribute('number') ?? '1') === '1')
      const count = numberOf(item, 'time-modification', 'actual-notes')
      if (ends('start') && count > 1 && count < 100) tuplets.set(line, { id: ++groups, count })
      const tuplet = tuplets.get(line)
      if (ends('stop')) tuplets.delete(line)
      const raw: Raw = {
        at, lasts, staff, line, length: type ? type + dotted(all(item, 'dot').length) : lengthOf(lasts), notes: [],
        ...(joined && { beam: joined }), ...(tuplet && { tuplet }),
        ...((first(item, 'rest')?.getAttribute('measure') === 'yes' || !type) && { whole: true as const }),
      }
      raws.push(raw)
      return raw
    }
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
        const beats = textOf(item, 'time', 'beats').split('+').reduce((sum, n) => sum + parseInt(n, 10), 0)
        const unit = numberOf(item, 'time', 'beat-type')
        if (beats >= 1 && beats <= 32 && [1, 2, 4, 8, 16, 32].includes(unit)) meter = [beats, unit]
        if (numberOf(item, 'transpose', 'chromatic')) see('transposed')
      } else if (item.tagName === 'backup') move(-time(item))
      else if (item.tagName === 'forward') move(time(item))
      else if (item.tagName === 'barline') {
        if (first(item, 'repeat') || first(item, 'ending')) see('repeats')
      } else if (item.tagName === 'sound') tempo(Number(item.getAttribute('tempo')))
      else if (item.tagName === 'direction') {
        const sound = Number(first(item, 'sound')?.getAttribute('tempo'))
        const mark = all(item, 'direction-type').flatMap((d) => all(d, 'metronome'))[0]
        const unit = LASTS.find(([length]) => length === TYPES[textOf(mark, 'beat-unit')])?.[1] ?? NaN
        tempo(sound || numberOf(mark, 'per-minute') * unit * (first(mark, 'beat-unit-dot') ? 1.5 : 1))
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
        if (!first(item, 'chord') && !grace) chord = undefined
        if (first(item, 'rest')) {
          if (item.getAttribute('print-object') !== 'no' && length) write(item, at, length)
          continue
        }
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
          if (!first(item, 'chord') || !chord) chord = write(item, at, length)
          const staff = textOf(item, 'staff') || '1'
          const finger = numberOf(item, 'notations', 'technical', 'fingering')
          const mark: Raw['notes'][number] = { struck: { at, end: at + length, note: pitch.note, staff, bar }, ...([1, 2, 3, 4, 5].includes(finger) && { finger }) }
          chord.notes.push(mark)
          const from = lastWritten.get(pitch.note.midi)
          lastWritten.set(pitch.note.midi, mark)
          if (all(item, 'tie').some((t) => t.getAttribute('type') === 'stop') && before && Math.abs(before.end - at) <= 2) {
            before.end = at + length
            mark.tied = true
            if (from) from.tie = true
            continue
          }
          const one: Struck = { ...mark.struck, ...(mark.finger && { finger: mark.finger }) }
          struck.push(one)
          latest.set(pitch.note.midi, one)
        }
      }
    }
    // Only a rest for the whole bar goes in its middle. In a short first bar it may be written as an ordinary one.
    for (const raw of raws.slice(rawsBefore)) if (!raw.notes.length && raw.lasts === end - start && (raw.whole || raw.length === 'w')) Object.assign(raw, { whole: true, length: 'w' })
      else delete raw.whole
    bars.push({ at: start, lasts: end - start, time: meter })
    start = end
  })
  if (!struck.length) return null

  // Voices are written one after the other, so a clef change is matched to notes by its time and not by where it is in the file.
  const clefAt = (staff: string, at: number) => clefs.filter((c) => c.staff === staff && c.at <= at).sort((a, b) => a.at - b.at).at(-1)?.clef
  const staffOf = ({ at, staff, note: n }: Struck): PieceNote['staff'] => clefAt(staff, at) ?? (n.midi >= 60 ? 'treble' : 'bass')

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
  const marks = raws.flatMap(({ notes, staff, ...mark }): Mark[] => {
    if (!notes.length) return [{ ...mark, staff: clefAt(staff, mark.at) ?? (staff === '1' ? 'treble' : 'bass'), notes: [] }]
    // A chord may be spread over both staves.
    return (['treble', 'bass'] as const).flatMap((kind) => {
      const here = notes.filter((n) => staffOf(n.struck) === kind)
      return here.length ? [{ ...mark, staff: kind, notes: here.map(({ struck: s, ...n }) => ({ name: ascii(s.note), ...n })) }] : []
    })
  })
  const written: Writing = { bars, marks: hasBeams ? marks : beamed(marks, bars), tempos }
  return { title, bars: measures.length, firstBar: pickup ? 0 : 1, keys, steps, found, written }
}

/** Anything the app can't spell, such as a quarter tone, becomes the nearest piano key. */
function readPitch(pitch: Xml): { note: Note; respelled: boolean } | null {
  const [step, octave, alter] = [textOf(pitch, 'step'), numberOf(pitch, 'octave'), numberOf(pitch, 'alter') || 0]
  if (!/^[A-G]$/.test(step) || !Number.isInteger(octave) || octave < 0 || octave > 9 || Math.abs(alter) > 4) return null
  if (Number.isInteger(alter) && Math.abs(alter) <= 2) return { note: note(step + (alter > 0 ? '#' : 'b').repeat(Math.abs(alter)) + octave), respelled: false }
  return { note: fromMidi(note(step + octave).midi + Math.round(alter), alter < 0), respelled: true }
}
