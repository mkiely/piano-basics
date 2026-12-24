/**
 * Worksheets to print, with their answers. Made from theory rules and a sheet number, so the same number always gives the same questions.
 * No browser APIs here.
 */
import { chordFingers, scaleFingers } from './fingering.ts'
import { chordsIn, FLAT_KEYS, ORDER, relative, SHARP_KEYS, shortKey, size, spell } from './harmony.ts'
import { keyNames } from './keys.ts'
import type { Clef, Step } from './lessons.ts'
import { fraction, VALUES, type Length } from './rhythm.ts'
import { keyTitle, signature, signatureTitle, usesFlats, type KeyName } from './signatures.ts'
import { LANDMARKS } from './staves.ts'
import { LOUDNESS, SIGNS, SPEED } from './terms.ts'
import { alphabetFrom, chord, fullName, isBlack, note, ORDINAL, pitchName, position, scale, transpose, type Note, type Quality } from './theory.ts'

export interface Question {
  /** In words. Drawings may need none. */
  ask?: string
  music?: { clef: Clef; key: KeyName; steps: Step[] }
  /** The player draws the music, so it is only on the answer page. */
  draw?: true
  /** A key marked on a keyboard. */
  marked?: number
  symbol?: Length
  answer: string
}
export interface Section { title: string; how: string; questions: Question[] }

export const MOST_SHEETS = 9999
export const isSheet = (n: number) => Number.isInteger(n) && n >= 1 && n <= MOST_SHEETS

type Random = () => number
/** The same row of numbers for the same start, on every device. */
function seeded(seed: number): Random {
  let s = (seed * 7919) % 2147483647
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647
  // The first few are close together for neighbouring sheets.
  for (let i = 0; i < 5; i++) next()
  return next
}
const pick = <T,>(random: Random, items: readonly T[]) => items[Math.floor(random() * items.length)]
/** So many different questions. Asking the same thing twice would be a waste of paper. */
function several(count: number, make: () => Question): Question[] {
  const all = new Map<string, Question>()
  for (let tries = 0; all.size < count && tries < 2000; tries++) {
    const q = make()
    all.set(JSON.stringify([q.ask, q.music, q.marked, q.symbol]), q)
  }
  return [...all.values()]
}

const on = (clef: Clef, notes: Note[], key: KeyName = 'C') => ({ clef, key, steps: [{ notes }] })
const EMPTY = (key: KeyName, clef: Clef) => ({ clef, key, steps: [{ notes: [] }] })
/** Natural notes on one staff. */
const naturals = (from: string, to: string) => {
  const [low, high] = [position(note(from)), position(note(to))]
  return Array.from({ length: high - low + 1 }, (_, i) => note(`${'CDEFGAB'[(low + i) % 7]}${Math.floor((low + i) / 7)}`))
}
const nameNotes = (random: Random, count: number, treble: Note[], bass: Note[], how = 'Write the letter under each note.'): Section => ({
  title: 'Name the notes', how,
  questions: several(count, () => {
    const clef = pick(random, ['treble', 'bass'] as const)
    const n = pick(random, clef === 'treble' ? treble : bass)
    return { music: on(clef, [n]), answer: pitchName(n) }
  }),
})
const TREBLE = naturals('E4', 'F5')
const BASS = naturals('G2', 'A3')
const EASY_KEYS: KeyName[] = ['G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Ab']
const FINGERED = ['C', 'G', 'D', 'A', 'E', 'F'] as const
const triad = (random: Random, roots: string[]) => {
  const quality = pick(random, ['major', 'minor'] as Quality[])
  const root = note(pick(random, roots))
  return { root, quality, ...chord(root, quality), name: `${pitchName(root)} ${quality}` }
}

const MAKERS: Record<number, (random: Random) => Section[]> = {
  1: (random) => [
    {
      title: 'Music alphabet', how: 'Write the missing letter. Some go up and some go down.',
      questions: several(6, () => {
        const step = pick(random, [1, -1])
        const row = alphabetFrom(pick(random, [...'ABCDEFG']), step).slice(0, 4)
        const gap = 1 + Math.floor(random() * 3)
        return { ask: `${step > 0 ? 'Up' : 'Down'}: ${row.map((l, i) => (i === gap ? '__' : l)).join('  ')}`, answer: row[gap] }
      }),
    },
    {
      title: 'Name the keys', how: 'Write the letter of the key with a dot.',
      questions: several(4, () => {
        const midi = pick(random, naturals('C4', 'B4')).midi
        return { marked: midi, answer: keyNames(midi)[0] }
      }),
    },
    nameNotes(random, 6, naturals('C4', 'G4'), naturals('C3', 'G3')),
    {
      title: 'Finger numbers', how: 'The hand rests on five white keys, from C up to G. Write the finger.',
      questions: several(4, () => {
        const [hand, place] = [pick(random, ['Right', 'Left']), Math.floor(random() * 5)]
        return { ask: `${hand} hand plays ${'CDEFG'[place]}`, answer: String(hand === 'Right' ? place + 1 : 5 - place) }
      }),
    },
  ],
  2: (random) => [
    {
      title: 'Step or skip', how: 'From the first note to the second: write step or skip, and up or down.',
      questions: several(6, () => {
        const [clef, pool] = pick(random, [['treble', TREBLE], ['bass', BASS]] as const)
        const from = Math.floor(random() * pool.length)
        const by = pick(random, [-2, -1, 1, 2].filter((m) => pool[from + m]))
        return { music: { clef, key: 'C', steps: [{ notes: [pool[from]] }, { notes: [pool[from + by]] }] }, answer: `${Math.abs(by) === 1 ? 'step' : 'skip'} ${by > 0 ? 'up' : 'down'}` }
      }),
    },
    {
      title: 'Landmark notes', how: 'Write the letter and its number, such as C4.',
      questions: several(6, () => {
        const n = pick(random, LANDMARKS)
        return { music: on(n.midi < 60 ? 'bass' : 'treble', [n]), answer: fullName(n) }
      }),
    },
    {
      title: 'Draw the notes', how: 'Draw each note on its staff.',
      questions: several(6, () => {
        const clef = pick(random, ['treble', 'bass'] as const)
        const n = pick(random, clef === 'treble' ? TREBLE : BASS)
        return { ask: fullName(n), music: on(clef, [n]), draw: true, answer: fullName(n) }
      }),
    },
    {
      title: 'How long?', how: 'Write how many beats each note or rest lasts, when a quarter note is one beat.',
      questions: several(6, () => {
        const v = pick(random, VALUES)
        return { symbol: pick(random, [v.length, v.rest]), answer: v.beats }
      }),
    },
  ],
  3: (random) => [
    nameNotes(random, 12, TREBLE, BASS),
    {
      title: 'Intervals', how: 'Write how far apart the notes are, counting both: 2nd, 3rd, 4th or 5th.',
      questions: several(6, () => {
        const [clef, pool] = pick(random, [['treble', TREBLE], ['bass', BASS]] as const)
        const low = Math.floor(random() * (pool.length - 1))
        const high = low + 1 + Math.floor(random() * Math.min(4, pool.length - 1 - low))
        return { music: on(clef, [pool[low], pool[high]]), answer: ORDINAL[size(pool[low], pool[high])] }
      }),
    },
    {
      title: 'Fill the bar', how: 'Write the one note that makes each bar complete.',
      questions: several(6, () => {
        const beats = pick(random, [2, 3, 4])
        const missing = pick(random, (['8', 'q', 'h', 'hd'] as const).filter((l) => fraction(l) * 4 < beats))
        const rest: Length[] = []
        for (let left = beats - fraction(missing) * 4; left > 0; ) {
          const next = pick(random, (['8', 'q', 'h'] as const).filter((l) => fraction(l) * 4 <= left))
          rest.push(next)
          left -= fraction(next) * 4
        }
        const name = (l: Length) => ({ 8: 'eighth', q: 'quarter', h: 'half', hd: 'dotted half' })[l as '8' | 'q' | 'h' | 'hd']
        return { ask: `${beats}/4: ${rest.map(name).join(' + ')} +`, answer: name(missing) }
      }),
    },
    {
      title: 'Count them', how: 'Write how many fit in one bar.',
      questions: several(4, () => {
        const [beats, value] = pick(random, [[2, 4], [3, 4], [4, 4], [6, 8]])
        const [plural, count] = pick(random, [['Quarter notes', 4], ['Eighth notes', 8], ['Sixteenth notes', 16]] as const)
        return { ask: `${plural} in ${beats}/${value}`, answer: String((beats * count) / value) }
      }),
    },
  ],
  4: (random) => [
    {
      title: 'Half or whole step', how: 'Look at a keyboard if you need to. Write half or whole.',
      questions: several(6, () => {
        for (;;) {
          const from = pick(random, naturals('C4', 'B4'))
          const start = transpose(from, 0, pick(random, [-1, 0, 0, 1]))
          const by = pick(random, [1, 2])
          const to = transpose(start, 1, by)
          // Only names in everyday use.
          if (Math.abs(to.alter) < 2 && [start, to].every((n) => !n.alter || isBlack(n.midi))) return { ask: `${pitchName(start)} up to ${pitchName(to)}`, answer: by === 1 ? 'half' : 'whole' }
        }
      }),
    },
    {
      title: 'Two names', how: 'Write the other name of each black key.',
      questions: several(4, () => {
        const names = keyNames(pick(random, [61, 63, 66, 68, 70]))
        const sharp = random() < 0.5
        return { ask: names[sharp ? 0 : 1], answer: names[sharp ? 1 : 0] }
      }),
    },
    {
      title: 'Name the major key', how: 'Write the major key that has each signature.',
      questions: several(6, () => {
        const key = pick(random, ['C', ...EASY_KEYS] as KeyName[])
        return { music: EMPTY(key, pick(random, ['treble', 'bass'] as const)), answer: shortKey(key) }
      }),
    },
    {
      title: 'Use the signature', how: 'Write each note with its sharp or flat, if the signature gives it one.',
      questions: several(6, () => {
        const key = pick(random, EASY_KEYS)
        const clef = pick(random, ['treble', 'bass'] as const)
        const n = pick(random, clef === 'treble' ? TREBLE : BASS)
        const played = transpose(n, 0, signature[key][n.letter] ?? 0)
        return { music: on(clef, [played], key), answer: pitchName(played) }
      }),
    },
  ],
  5: (random) => [
    {
      title: 'Spell the chords', how: 'Write the three notes, from the bottom up.',
      questions: several(6, () => {
        const t = triad(random, ['C4', 'D4', 'E4', 'F4', 'G4', 'A4'])
        return { ask: t.name, answer: spell(t.notes) }
      }),
    },
    {
      title: 'Major or minor', how: 'Write the name of each chord, such as C or Cm.',
      questions: several(6, () => {
        const clef = pick(random, ['treble', 'bass'] as const)
        const t = triad(random, clef === 'treble' ? ['E4', 'F4', 'G4', 'A4'] : ['G2', 'A2', 'C3', 'D3'])
        return { music: on(clef, t.notes), answer: t.label }
      }),
    },
    {
      title: 'Draw the chords', how: 'Draw all three notes, with any sharps or flats they need.',
      questions: several(6, () => {
        const clef = pick(random, ['treble', 'bass'] as const)
        const t = triad(random, clef === 'treble' ? ['E4', 'F4', 'G4', 'A4'] : ['G2', 'A2', 'C3', 'D3'])
        return { ask: t.name, music: on(clef, t.notes), draw: true, answer: t.label }
      }),
    },
    {
      title: 'Finish the scales', how: 'Each is a major scale. Write the missing note, with its sharp or flat if it has one.',
      questions: several(4, () => {
        const notes = scale(note(`${pick(random, ['C', 'G', 'D', 'A', 'F', 'Bb'])}4`), 'major')
        const gap = 1 + Math.floor(random() * 6)
        return { ask: notes.map((n, i) => (i === gap ? '__' : pitchName(n))).join('  '), answer: pitchName(notes[gap]) }
      }),
    },
  ],
  6: (random) => [
    {
      title: 'Inversions', how: 'Write the chord, and root, 1st or 2nd for its shape.',
      questions: several(6, () => {
        const [quality, inversion] = [pick(random, ['major', 'minor'] as Quality[]), Math.floor(random() * 3)]
        const root = note(pick(random, ['C4', 'D4', 'E4', 'F4', 'G4']))
        return { music: on('treble', chord(root, quality, inversion).notes), answer: `${chord(root, quality).label}, ${['root', '1st', '2nd'][inversion]}` }
      }),
    },
    {
      title: 'Scale fingers', how: 'One octave going up. Write the missing finger.',
      questions: several(6, () => {
        const [tonic, hand, gap] = [pick(random, FINGERED), pick(random, ['right', 'left'] as const), 1 + Math.floor(random() * 6)]
        const fingers = scaleFingers(note(`${tonic}4`), hand)!
        return { ask: `${tonic} major, ${hand}: ${fingers.map((f, i) => (i === gap ? '__' : f)).join(' ')}`, answer: String(fingers[gap]) }
      }),
    },
    {
      title: 'Chord fingers', how: 'Write the three usual fingers, from the lowest note up.',
      questions: several(4, () => {
        const [hand, inversion] = [pick(random, ['right', 'left'] as const), Math.floor(random() * 3)]
        const { notes } = chord(note('C4'), 'major', inversion)
        return { ask: `${spell(notes)}, ${hand} hand`, answer: chordFingers(notes, hand)!.join(' ') }
      }),
    },
    {
      title: 'Around the circle', how: 'Use the circle of fifths if you need to.',
      questions: several(6, () => {
        const key = pick(random, EASY_KEYS)
        const way = pick(random, [0, 1, -1])
        if (!way) return { ask: `Sharps or flats in ${keyTitle(key)}`, answer: signatureTitle(key) }
        const line: KeyName[] = [...[...FLAT_KEYS].reverse(), 'C', ...SHARP_KEYS]
        return { ask: `The key a fifth ${way > 0 ? 'above' : 'below'} ${shortKey(key)}`, answer: shortKey(line[line.indexOf(key) + way]) }
      }),
    },
  ],
  7: (random) => [
    {
      title: 'Relative keys', how: 'Write the minor key with the same signature as the major one, or the other way round.',
      questions: several(6, () => {
        const major = pick(random, ['C', ...EASY_KEYS] as KeyName[])
        const key = pick(random, [major, relative(major)])
        return { ask: keyTitle(key), answer: keyTitle(relative(key)) }
      }),
    },
    {
      title: 'The raised 7th', how: 'Write the note that a harmonic minor scale raises, as it is after raising.',
      questions: several(4, () => {
        const tonic = pick(random, ['A', 'E', 'B', 'D', 'G', 'C'])
        return { ask: `${tonic} minor`, answer: pitchName(scale(note(`${tonic}4`), 'harmonicMinor')[6]) }
      }),
    },
    {
      title: 'Both hands', how: 'Write the lower note, then the higher one.',
      questions: several(3, () => {
        const notes = [pick(random, BASS), pick(random, TREBLE)]
        return { music: on('grand', notes), answer: spell(notes) }
      }),
    },
    {
      title: 'Signs and words', how: 'Write what each one means.',
      questions: several(8, () => {
        const { name, meaning } = pick(random, [...LOUDNESS, ...SPEED, ...SIGNS.slice(0, 4)])
        return { ask: name, answer: meaning }
      }),
    },
  ],
  8: (random) => {
    const inKey = () => {
      const key = pick(random, ['C', 'G', 'D', 'F', 'Bb'] as KeyName[])
      return { key, ...pick(random, chordsIn(key)) }
    }
    return [
      {
        title: 'Name the chord', how: 'Write the chord that each numeral stands for.',
        questions: several(6, () => {
          const { key, numeral, label } = inKey()
          return { ask: `${numeral} in ${keyTitle(key)}`, answer: label }
        }),
      },
      {
        title: 'Name the numeral', how: 'Capitals for major chords, small letters for minor, and ° for diminished.',
        questions: several(6, () => {
          const { key, numeral, label } = inKey()
          return { ask: `${label} in ${keyTitle(key)}`, answer: numeral }
        }),
      },
      {
        title: 'Seventh chords', how: 'Write the four notes of each V7, from the root up.',
        questions: several(4, () => {
          const key = pick(random, ['C', 'G', 'D', 'A', 'F', 'Bb', 'Eb'] as KeyName[])
          const { notes, label } = chord(chordsIn(key)[4].root, 'dom7')
          return { ask: `${label}, the V7 of ${shortKey(key)}`, answer: spell(notes) }
        }),
      },
      nameNotes(random, 12, [...naturals('B3', 'D4'), ...naturals('G5', 'C6')], [...naturals('C2', 'F2'), ...naturals('B3', 'D4')], 'These need ledger lines, or sit just outside the staff. Write the letter under each note.'),
      {
        title: 'Look back', how: 'Write the sharps or flats of each major key, in the order they are written.',
        questions: several(4, () => {
          const key = pick(random, EASY_KEYS)
          const count = Object.keys(signature[key]).length
          const flats = usesFlats(key)
          return { ask: keyTitle(key), answer: [...ORDER[flats ? 'flats' : 'sharps']].slice(0, count).map((l) => l + (flats ? '♭' : '♯')).join(' ') }
        }),
      },
    ]
  },
}

export const worksheet = (level: number, sheet: number): Section[] => MAKERS[level](seeded(sheet))
