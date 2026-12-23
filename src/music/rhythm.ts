/** Note and rest lengths, and the example bars on the theory pages. */

/** VexFlow's names: a letter or number for the length, `d` for a dot, `r` for a rest. */
export type Length = `${'w' | 'h' | 'q' | '8' | '16'}${'' | 'd'}${'' | 'r'}`

export const VALUES = [
  { length: 'w', rest: 'wr', name: 'Whole', plural: 'whole', count: 1, beats: '4 beats' },
  { length: 'h', rest: 'hr', name: 'Half', plural: 'halves', count: 2, beats: '2 beats' },
  { length: 'q', rest: 'qr', name: 'Quarter', plural: 'quarters', count: 4, beats: '1 beat' },
  { length: '8', rest: '8r', name: 'Eighth', plural: 'eighths', count: 8, beats: '½ beat' },
  { length: '16', rest: '16r', name: 'Sixteenth', plural: 'sixteenths', count: 16, beats: '¼ beat' },
] as const

const FRACTION = { w: 1, h: 1 / 2, q: 1 / 4, 8: 1 / 8, 16: 1 / 16 }
/** As a fraction of a whole note. */
export function fraction(length: Length): number {
  const base = length.replace(/[dr]/g, '') as keyof typeof FRACTION
  return FRACTION[base] * (length.includes('d') ? 1.5 : 1)
}

export interface Bar {
  time: `${number}/${number}`
  notes: Length[]
  /** What to say on each note. Empty where nothing starts. */
  counts: string[]
  /** How many notes each beam joins, when it isn't one beat's worth. */
  beam?: number
}

export const DOTS: Bar[] = [
  { time: '4/4', notes: ['hd', 'q'], counts: ['1 2 3', '4'] },
  { time: '4/4', notes: ['qd', '8', 'h'], counts: ['1 2', '&', '3 4'] },
]
export const COUNTING: Bar[] = [
  { time: '4/4', notes: ['q', 'q', 'h'], counts: ['1', '2', '3 4'] },
  { time: '4/4', notes: ['q', '8', '8', 'qr', 'q'], counts: ['1', '2', '&', '(3)', '4'] },
  { time: '4/4', notes: ['16', '16', '16', '16', 'q', 'h'], counts: ['1', 'e', '&', 'a', '2', '3 4'] },
]
export const TIMES: { bar: Bar; name: string; about: string }[] = [
  { name: '4/4', bar: { time: '4/4', notes: ['q', 'q', 'q', 'q'], counts: ['1', '2', '3', '4'] },
    about: 'Four quarter-note beats in each bar. The first is strongest and the third a little strong. It is so common that it is also written as a C.' },
  { name: '3/4', bar: { time: '3/4', notes: ['q', 'q', 'q'], counts: ['1', '2', '3'] },
    about: 'Three quarter-note beats: strong, light, light. This is the time of a waltz.' },
  { name: '2/4', bar: { time: '2/4', notes: ['q', 'q'], counts: ['1', '2'] },
    about: 'Two quarter-note beats: strong, light. It feels like marching: left, right.' },
  { name: '6/8', bar: { time: '6/8', notes: ['8', '8', '8', '8', '8', '8'], counts: ['1', '2', '3', '4', '5', '6'], beam: 3 },
    about: 'Six eighth notes in two groups of three, with weight on 1 and 4. At speed you feel two beats, each a dotted quarter long.' },
]
