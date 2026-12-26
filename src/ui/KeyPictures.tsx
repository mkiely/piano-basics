/** Notes, scales and chords drawn on the piano keys, for the theory pages. */
import { MAJOR_STEPS, stepName } from '../music/building.ts'
import type { Hand } from '../music/fingering.ts'
import { spokenName } from '../music/keys.ts'
import { chord, isBlack, midiOf, note, pitchName, type Note, type Quality } from '../music/theory.ts'
import { KeyDiagram, type Hop } from './KeyDiagram.tsx'

/** The keys around some notes, lowest first, starting and ending on a white one. */
export const around = (notes: Note[]) => {
  const [from, to] = [notes[0].midi, notes.at(-1)!.midi]
  return { from: isBlack(from) ? from - 1 : from, to: isBlack(to) ? to + 1 : to }
}
export const spoken = (notes: Note[]) => notes.map(spokenName).join(', ')
const parse = (names: string) => names.split(' ').map(note)
/** Labels for some keys and nothing on the others. */
const labels = (notes: Note[], text: (n: Note, i: number) => string[]) => (midi: number) => {
  const i = notes.findIndex((n) => n.midi === midi)
  return i < 0 ? [] : text(notes[i], i)
}

/** Eight notes on the keys, numbered, with the size of each step. In a major scale, steps that don't fit the pattern are marked. */
export function ScaleKeys({ notes, minor }: { notes: Note[]; minor?: boolean }) {
  const hops = notes.slice(1).map((n, i) => {
    const size = n.midi - notes[i].midi
    const wrong = !minor && size !== MAJOR_STEPS[i]
    return { from: notes[i].midi, to: n.midi, text: stepName(size) + (wrong ? ' ✗' : ''), wrong }
  })
  const wrong = hops.flatMap((h, i) => (h.wrong ? [i + 1] : []))
  const fit = minor ? '' : wrong.length ? ` Steps that don't fit the major pattern: ${wrong.join(', ')}.` : ' They fit the major pattern.'
  return (
    <KeyDiagram {...around(notes)} hops={hops} lit={notes.map((n) => n.midi)} label={labels(notes, (n, i) => [pitchName(n), String(i + 1)])}
      description={`Piano keys numbered 1 to 8: ${spoken(notes)}. The steps between them are ${hops.map((h) => stepName(h.to - h.from)).join(', ')}.${fit}`} />
  )
}

/** Some notes such as "C4 E4 G4", coloured in, with arrows between them if there are words for those. */
export function NoteKeys({ notes: names, from, to, hops = [], extra }: { notes: string; from: string; to: string; hops?: string[]; /** Second lines for the keys, such as fingers. */ extra?: string[] }) {
  const notes = parse(names)
  const arrows: Hop[] = hops.map((text, i) => ({ from: notes[i].midi, to: notes[i + 1].midi, text }))
  return (
    <KeyDiagram from={note(from).midi} to={note(to).midi} lit={notes.map((n) => n.midi)} hops={arrows} label={labels(notes, (n, i) => [pitchName(n), ...(extra ? [extra[i]] : [])])}
      description={`Piano keys with these marked: ${notes.map((n, i) => spokenName(n) + (extra ? ` (${extra[i]})` : '')).join(', ')}.${hops.length ? ` Between them: ${hops.join(', ')}.` : ''}`} />
  )
}

/** A hand resting on some notes such as "C4 E4 G4", coloured in and named above the keys. */
export function HandKeys({ hand, notes: names, fingers, from, to }: { hand: Hand; notes: string; fingers: (notes: Note[]) => number[]; from: string; to: string }) {
  const notes = parse(names)
  const [keys, used] = [notes.map((n) => n.midi), fingers(notes)]
  return (
    <KeyDiagram from={midiOf(from)} to={midiOf(to)} lit={keys} hand={{ side: hand, fingers: used, keys }} label={labels(notes, (n) => [pitchName(n)])}
      description={`A ${hand} hand on the piano keys, seen from above: ${notes.map((n, i) => `finger ${used[i]} on ${spokenName(n)}`).join(', ')}.`} />
  )
}

/** Every half step counted from one note to another, up or down. */
export function CountKeys({ from, to, low = 'C4', high = 'C5' }: { from: string; to: string; low?: string; high?: string }) {
  const [a, b] = [note(from), note(to)]
  const way = Math.sign(b.midi - a.midi)
  const count = Math.abs(b.midi - a.midi)
  return (
    <KeyDiagram from={note(low).midi} to={note(high).midi} lit={[a.midi, b.midi]} label={labels([a, b], (n) => [pitchName(n)])}
      hops={Array.from({ length: count }, (_, i) => ({ from: a.midi + i * way, to: a.midi + (i + 1) * way, text: String(i + 1) }))}
      description={`Piano keys with arrows counting ${count} half steps ${way > 0 ? 'up' : 'down'} from ${spokenName(a)} to ${spokenName(b)}`} />
  )
}

/** A chord on C, with the half steps between its notes. */
export function ChordKeys({ quality }: { quality: Quality }) {
  const { notes } = chord(note('C4'), quality)
  return (
    <KeyDiagram from={midiOf('C4')} to={midiOf('C5')} lit={notes.map((n) => n.midi)} label={labels(notes, (n) => [pitchName(n)])}
      hops={notes.slice(1).map((n, i) => ({ from: notes[i].midi, to: n.midi, text: `${n.midi - notes[i].midi} half steps` }))}
      description={`Piano keys with ${spoken(notes)} marked, ${notes.slice(1).map((n, i) => n.midi - notes[i].midi).join(', then ')} half steps apart`} />
  )
}
