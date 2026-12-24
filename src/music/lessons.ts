import type { Range } from '../piano.ts'
import { chordFingers, fiveFinger as fiveFingers, scaleFingers, type Hand } from './fingering.ts'
import { notesIn, SIGHT_KEYS, signature, tonicLetter, type KeyName } from './signatures.ts'
import { chord, fullName, note, position, scale, transpose, type Note, type Quality } from './theory.ts'

/* Every exercise is generated from music theory rules. No songs are stored anywhere. */

export interface Step {
  notes: Note[]
  label?: string
  /**
   * Notes one hand keeps down while the other moves. They are in `notes` only on the step where they are struck.
   * Holding can't be checked: a held note fades until it can't be heard.
   */
  hold?: Note[]
  /** The usual finger for each of `notes`. Only in lessons with an accepted fingering, so nothing has to be guessed. */
  fingers?: number[]
}
export type Clef = 'treble' | 'bass' | 'grand'
export interface Exercise { key: KeyName; steps: Step[] }
export interface Context {
  random: () => number
  length: number
  /** How often a note has been missed; missed notes come up more. */
  weight: (midi: number) => number
  /** The keys the player has. Nothing outside it is asked for. */
  range: Range
  /** For lessons with a choice of key. A surprise when left out. */
  key?: KeyName
}
/** The buttons on the home page, in order. The ids are used in addresses, so keep them stable. */
export const groups = [
  { id: 'reading', name: 'Reading notes', blurb: 'Find the notes on the staff, one at a time' },
  { id: 'chords', name: 'Chords', blurb: 'Three or four notes together, and moving between them' },
  { id: 'intervals', name: 'Intervals', blurb: 'Hear and read the distance between two notes' },
  { id: 'scales', name: 'Scales and patterns', blurb: 'Notes in order, up and down the keys' },
  { id: 'sight', name: 'Sight reading', blurb: 'New notes every time, in a key you choose' },
  { id: 'ear', name: 'Playing by ear', blurb: 'Listen, then play back what you heard' },
  { id: 'coordination', name: 'Hand coordination', blurb: 'Both hands taking turns, moving together and holding' },
] as const
export type Group = (typeof groups)[number]

export interface Lesson {
  id: string
  group: Group['id']
  name: string
  blurb: string
  clef: Clef
  /** The player chooses the key, so its runs are compared only with others in the same key. */
  keyed?: true
  /** Played aloud in phrases of `PHRASE` notes, to be played back. Only the first note of each is on the staff. */
  byEar?: true
  /** Null when the player's keyboard has too few of the keys this lesson needs. Only the range decides that, and the key if there is a choice. */
  generate: (ctx: Context) => Exercise | null
}

const pick = <T,>(ctx: Context, items: T[]) => items[Math.floor(ctx.random() * items.length)]
const same = (a: Step | undefined, b: Step) => !!a && a.notes.map((n) => n.midi).join() === b.notes.map((n) => n.midi).join()

/** Fill a session, never asking for the same thing twice in a row. */
function fill(count: number, next: (previous: Step | undefined, index: number) => Step): Step[] {
  const steps: Step[] = []
  while (steps.length < count) {
    let step = next(steps.at(-1), steps.length)
    for (let tries = 0; same(steps.at(-1), step) && tries < 50; tries++) step = next(steps.at(-1), steps.length)
    steps.push(step)
  }
  return steps
}
/** A chord with its usual fingers. */
const fingered = (step: Step, hand: Hand): Step => ({ ...step, fingers: chordFingers(step.notes, hand) })
const chordCount = (ctx: Context) => Math.ceil(ctx.length * 0.6)

const fits = ({ range }: Context, notes: Note[]) => notes.every((n) => n.midi >= range.low && n.midi <= range.high)
/** Fewer different notes or chords than these would be too repetitive. */
const FEWEST_NOTES = 5
const FEWEST_CHORDS = 4

function white(from: string, to: string): Note[] {
  const out: Note[] = []
  const end = position(note(to))
  for (let octave = 1; octave < 8; octave++)
    for (const l of 'CDEFGAB') {
      const n = note(l + octave)
      if (position(n) >= position(note(from)) && position(n) <= end) out.push(n)
    }
  return out
}

const reading = (id: string, name: string, blurb: string, clef: Clef, pool: Note[]): Lesson => ({
  id, group: 'reading', name, blurb, clef,
  generate: (ctx) => {
    const playable = pool.filter((n) => fits(ctx, [n]))
    if (playable.length < FEWEST_NOTES) return null
    // Reading across both staves needs notes on both.
    if (clef === 'grand' && new Set(playable.map((n) => n.midi >= 60)).size < 2) return null
    const weights = playable.map((n) => 1 + ctx.weight(n.midi))
    const total = weights.reduce((a, b) => a + b, 0)
    return {
      key: 'C',
      steps: fill(ctx.length, () => {
        let r = ctx.random() * total
        return { notes: [playable[weights.findIndex((w) => (r -= w) < 0)] ?? playable[0]] }
      }),
    }
  },
})

const chords = (id: string, name: string, blurb: string, clef: Clef, roots: string[], qualities: Quality[], inversions = [0]): Lesson => ({
  id, group: 'chords', name, blurb, clef,
  generate: (ctx) => {
    const playable = everyChord(roots, qualities, inversions).filter((c) => fits(ctx, c.notes))
      .map((c) => fingered(c, clef === 'bass' ? 'left' : 'right'))
    if (playable.length < FEWEST_CHORDS) return null
    return { key: 'C', steps: fill(chordCount(ctx), () => pick(ctx, playable)) }
  },
})
const everyChord = (roots: string[], qualities: Quality[], inversions = [0]) =>
  roots.flatMap((r) => qualities.flatMap((q) => inversions.map((i) => chord(note(r), q, i))))

const TRIADS: [number, Quality][] = [[0, 'major'], [1, 'minor'], [3, 'major'], [4, 'major'], [5, 'minor']]

const progression: Lesson = {
  id: 'progressions', group: 'chords', name: 'Chords in a key',
  blurb: 'Common chords in C, G or F, moving as little as possible', clef: 'treble',
  generate: (ctx) => {
    const keys = (['C', 'G', 'F'] as const).map((key) => {
      const degrees = scale(note(`${key}3`), 'major')
      const voicings = TRIADS.map(([degree, quality]) =>
        [0, 1].flatMap((up) => [0, 1, 2].map((inversion) => ({ inversion, ...chord(transpose(degrees[degree], up * 7, up * 12), quality, inversion) })))
          .filter((v) => v.notes[0].midi >= 59 && v.notes[0].midi <= 69 && fits(ctx, v.notes)))
      return { key, home: voicings[0].find((v) => v.inversion === 0), triads: voicings.filter((v) => v.length > 0) }
    }).filter((k) => k.home && k.triads.length >= FEWEST_CHORDS)
    if (!keys.length) return null
    const { key, home, triads } = pick(ctx, keys)
    return {
      key,
      steps: fill(chordCount(ctx), (previous) => {
        // Start on the home chord, then move to the nearest shape of each one.
        const { notes, label } = previous
          ? [...pick(ctx, triads)].sort((a, b) => Math.abs(a.notes[0].midi - previous.notes[0].midi) - Math.abs(b.notes[0].midi - previous.notes[0].midi))[0]
          : home!
        return fingered({ notes, label }, 'right')
      }),
    }
  },
}

const SWITCHING: [string, Quality][] = [['C', 'major'], ['G', 'major'], ['A', 'minor'], ['F', 'major']]
const distance = (a: Step, b: Step) => a.notes.reduce((sum, n, i) => sum + Math.abs(n.midi - b.notes[i].midi), 0)

/** One shape for each of the four chords, with the least movement between them that the keyboard allows. */
function closestShapes(ctx: Context): Step[] | null {
  // B3 to F5 stays on or next to the treble staff.
  const shapes = SWITCHING.map(([root, quality]) =>
    [3, 4, 5].flatMap((octave) => [0, 1, 2].map((inversion): Step => chord(note(root + octave), quality, inversion)))
      .filter((s) => s.notes[0].midi >= 59 && s.notes[2].midi <= 77 && fits(ctx, s.notes)))
  const sets = shapes.reduce<Step[][]>((all, options) => all.flatMap((set) => options.map((o) => [...set, o])), [[]])
  const movement = (set: Step[]) => set.reduce((sum, a, i) => sum + set.slice(i + 1).reduce((s, b) => s + distance(a, b), 0), 0)
  const height = (set: Step[]) => set.reduce((sum, s) => sum + s.notes[0].midi, 0)
  // Several sets tie. The lowest has C in its plain root position on most pianos.
  return sets.sort((a, b) => movement(a) - movement(b) || height(a) - height(b)).at(0) ?? null
}

const switching: Lesson = {
  id: 'chord-switching', group: 'chords', name: 'Chord switching',
  blurb: 'C, G, Am and F: back and forth in pairs, then in sequence', clef: 'treble',
  generate: (ctx) => {
    const shapes = closestShapes(ctx)
    if (!shapes) return null
    const shuffle = <T,>(items: T[]) => {
      const left = [...items]
      return items.map(() => left.splice(Math.floor(ctx.random() * left.length), 1)[0])
    }
    // The four switches the sequence needs come first, then the other two if the session is long enough.
    const pairs = [...shuffle([[0, 1], [1, 2], [2, 3], [3, 0]]), ...shuffle([[0, 2], [1, 3]])].slice(0, Math.max(2, Math.ceil(ctx.length / 5)))
    const order: number[] = []
    for (const pair of pairs) {
      // Never ask for the chord just played.
      const [a, b] = pair.includes(order.at(-1)!) ? (pair[0] === order.at(-1) ? [pair[1], pair[0]] : pair) : shuffle(pair)
      order.push(a, b, a, b)
    }
    // Then round and round, joining in after the last chord.
    const rounds = Math.max(1, Math.ceil((ctx.length - order.length) / SWITCHING.length))
    for (let i = 0; i < rounds * SWITCHING.length; i++) order.push((order.at(-1)! + 1) % SWITCHING.length)
    return { key: 'C', steps: order.map((i) => fingered(shapes[i], 'right')) }
  },
}

const broken: Lesson = {
  id: 'broken', group: 'chords', name: 'Broken chords', blurb: 'The same triads, one note at a time', clef: 'treble',
  generate: (ctx) => {
    const playable = everyChord(['C4', 'D4', 'E4', 'F4', 'G4', 'A4'], ['major', 'minor']).filter((c) => fits(ctx, c.notes))
    if (playable.length < FEWEST_CHORDS) return null
    const steps: Step[] = []
    while (steps.length < ctx.length) {
      const c = pick(ctx, playable)
      const pattern = [0, 1, 2, 1].map((i): Step => ({ notes: [c.notes[i]], label: i === 0 ? c.label : undefined, fingers: [chordFingers(c.notes, 'right')![i]] }))
      if (!same(steps.at(-1), pattern[0])) steps.push(...pattern)
    }
    return { key: 'C', steps }
  },
}

/** Notes in each phrase of a lesson played by ear. */
export const PHRASE = 3

const ORDINAL = ['', '', '2nd', '3rd', '4th', '5th', '6th', '7th']
const interval = (id: string, name: string, blurb: string, sizes: number[], clef: 'treble' | 'bass' = 'treble'): Lesson => ({
  id, group: 'intervals', name, blurb, clef,
  generate: (ctx) => {
    const pool = (clef === 'bass' ? white('G2', 'B3') : white('C4', 'G5')).filter((n) => fits(ctx, [n]))
    const bySize = sizes.map((size) => pool.slice(size - 1).map((high, i): Step => ({ notes: [pool[i], high], label: ORDINAL[size] })))
    // Every size the lesson promises has to be there, with some variety.
    if (bySize.some((pairs) => pairs.length < 2)) return null
    return { key: 'C', steps: fill(chordCount(ctx), () => pick(ctx, pick(ctx, bySize))) }
  },
})

/** Pairs of notes one after the other, a 2nd or a 3rd apart. The second is labelled with the distance. */
const stepOrSkip = (id: string, name: string, blurb: string, clef: Clef, all: Note[]): Lesson => ({
  id, group: 'intervals', name, blurb, clef,
  generate: (ctx) => {
    const pool = all.filter((n) => fits(ctx, [n]))
    if (pool.length < FEWEST_NOTES) return null
    const steps: Step[] = []
    while (steps.length < ctx.length) {
      const from = Math.floor(ctx.random() * pool.length)
      const by = pick(ctx, [-2, -1, 1, 2].filter((m) => pool[from + m]))
      const first: Step = { notes: [pool[from]] }
      if (!same(steps.at(-1), first)) steps.push(first, { notes: [pool[from + by]], label: ORDINAL[Math.abs(by) + 1] })
    }
    return { key: 'C', steps }
  },
})

// An upper note that sits on a harmonic of the lower one can't be told apart from it by ear.
const MASKED = new Set([12, 19, 24, 28, 31, 34, 36])
const together: Lesson = {
  id: 'together', group: 'coordination', name: 'Hands together', blurb: 'One note in each hand, on both staves', clef: 'grand',
  generate: (ctx) => {
    const left = white('G2', 'A3').filter((n) => fits(ctx, [n]))
    const right = white('C4', 'F5').filter((n) => fits(ctx, [n]))
    if (Math.min(left.length, right.length) < FEWEST_NOTES) return null
    return {
      key: 'C',
      steps: fill(chordCount(ctx), () => {
        const low = pick(ctx, left)
        return { notes: [low, pick(ctx, right.filter((n) => !MASKED.has(n.midi - low.midi)))] }
      }),
    }
  },
}

const scaleLesson = (id: string, name: string, blurb: string, clef: Clef, key: KeyName, tonic: string, kind: 'major' | 'harmonicMinor' = 'major'): Lesson => ({
  id, group: 'scales', name, blurb, clef,
  generate: (ctx) => {
    const up = scale(note(tonic), kind)
    if (!fits(ctx, up)) return null
    const fingers = scaleFingers(up[0], clef === 'bass' ? 'left' : 'right')
    const steps = up.map((n, i): Step => ({ notes: [n], fingers: fingers && [fingers[i]] }))
    return { key, steps: [...steps, ...steps.slice(0, -1).reverse()] }
  },
})

/** Move a step or a skip away from place `at`, staying in the pool. */
const wander = (ctx: Context, pool: Note[], at: number) => at + pick(ctx, [-2, -1, -1, 1, 1, 2].filter((m) => pool[at + m]))

// Five keys under each hand, neither hand moving.
const LEFT_FIVE = white('C3', 'G3')
const RIGHT_FIVE = white('C4', 'G4')

/** Which hand rests on these five keys. */
const handOf = (five: Note[]): Hand => (five === LEFT_FIVE ? 'left' : 'right')

const fiveFinger = (id: string, name: string, blurb: string, pool: Note[]): Lesson => ({
  id, group: 'scales', name, blurb, clef: handOf(pool) === 'left' ? 'bass' : 'treble',
  generate: (ctx) => {
    if (!fits(ctx, pool)) return null
    let at = 0
    return {
      key: 'C',
      steps: fill(ctx.length, (_, i) => {
        if (i) at = wander(ctx, pool, at)
        return { notes: [pool[at]], fingers: [fiveFingers(at, handOf(pool))] }
      }),
    }
  },
})

const echo: Lesson = {
  id: 'echo', group: 'ear', name: 'Echo three notes', blurb: 'Hear three notes from C to G, then play them back', clef: 'treble', byEar: true,
  generate: (ctx) => {
    if (!fits(ctx, RIGHT_FIVE)) return null
    const steps: Step[] = []
    while (steps.length < ctx.length) {
      let at = Math.floor(ctx.random() * RIGHT_FIVE.length)
      if (same(steps.at(-1), { notes: [RIGHT_FIVE[at]] })) continue
      for (let i = 0; i < PHRASE; i++) {
        if (i) at = wander(ctx, RIGHT_FIVE, at)
        steps.push({ notes: [RIGHT_FIVE[at]], fingers: [fiveFingers(at, 'right')] })
      }
    }
    return { key: 'C', steps }
  },
}

const alternating: Lesson = {
  id: 'alternating', group: 'coordination', name: 'Taking turns',
  blurb: 'One note at a time, left then right', clef: 'grand',
  generate: (ctx) => {
    if (!fits(ctx, [...LEFT_FIVE, ...RIGHT_FIVE])) return null
    const hands = [LEFT_FIVE, RIGHT_FIVE].map((pool) => ({ pool, at: Math.floor(ctx.random() * pool.length) }))
    return {
      key: 'C',
      steps: Array.from({ length: ctx.length }, (_, i) => {
        const hand = hands[i % 2]
        hand.at = wander(ctx, hand.pool, hand.at)
        return { notes: [hand.pool[hand.at]], fingers: [fiveFingers(hand.at, handOf(hand.pool))] }
      }),
    }
  },
}

/**
 * Where the two thumbs start. They must be an even number of letters apart: the gap grows by two each time,
 * so it then skips every octave and twelfth, which the detector can't confirm (see MASKED).
 */
const THUMBS = [['A3', 'C4'], ['B3', 'D4'], ['F3', 'C4'], ['G3', 'D4'], ['A3', 'E4']]
const contrary: Lesson = {
  id: 'contrary', group: 'coordination', name: 'Opposite directions',
  blurb: 'Hands move apart and back, using the same fingers', clef: 'grand',
  generate: (ctx) => {
    const keys = white('B2', 'B4')
    const places = THUMBS.map(([left, right]) => {
      const from = (name: string) => keys.findIndex((n) => n.midi === note(name).midi)
      return [0, 1, 2, 3, 4].map((finger): Step => ({ notes: [keys[from(left) - finger], keys[from(right) + finger]], fingers: [finger + 1, finger + 1] }))
    }).filter((place) => fits(ctx, place.flatMap((s) => s.notes)))
    if (!places.length) return null
    const place = pick(ctx, places)
    const steps = [place[0]]
    while (steps.length < chordCount(ctx)) {
      const reach = pick(ctx, [2, 3, 4])
      steps.push(...place.slice(1, reach + 1), ...place.slice(0, reach).reverse())
    }
    return { key: 'C', steps }
  },
}

/** Four steps for each thing held: one to strike it, then the other hand moves. */
const HELD_STEPS = 4

const chordMelody: Lesson = {
  id: 'chord-melody', group: 'coordination', name: 'Chord, then melody',
  blurb: 'Hold a left-hand chord while the right hand plays', clef: 'grand',
  generate: (ctx) => {
    // One shape for each chord, as near C3 as the keyboard allows and all on the bass staff.
    const shapes = SWITCHING.flatMap(([root, quality]) =>
      [2, 3].flatMap((octave) => [0, 1, 2].map((inversion): Step => chord(note(root + octave), quality, inversion)))
        .filter((s) => s.notes[0].midi >= 45 && s.notes[2].midi < 60 && fits(ctx, s.notes))
        .sort((a, b) => Math.abs(a.notes[0].midi - 48) - Math.abs(b.notes[0].midi - 48)).slice(0, 1))
    if (shapes.length < FEWEST_CHORDS || !fits(ctx, RIGHT_FIVE)) return null
    const steps: Step[] = []
    let last: Step | undefined
    while (steps.length < ctx.length) {
      const { notes: hold, label } = (last = pick(ctx, shapes.filter((s) => s !== last)))
      steps.push(fingered({ notes: hold, label, hold }, 'left'))
      // Start on a note of the chord, so the two hands sound right together.
      let at = pick(ctx, RIGHT_FIVE.flatMap((n, i) => (hold.some((h) => h.letter === n.letter) ? [i] : [])))
      for (let i = 1; i < HELD_STEPS; i++) {
        steps.push({ notes: [RIGHT_FIVE[at]], hold, fingers: [fiveFingers(at, 'right')] })
        at = wander(ctx, RIGHT_FIVE, at)
      }
    }
    return { key: 'C', steps }
  },
}

const holding: Lesson = {
  id: 'holding', group: 'coordination', name: 'Hold and move',
  blurb: 'One hand keeps a note down while the other plays', clef: 'grand',
  generate: (ctx) => {
    if (!fits(ctx, [...LEFT_FIVE, ...RIGHT_FIVE])) return null
    const steps: Step[] = []
    for (let turn = 0; steps.length < ctx.length; turn++) {
      const [still, moving] = turn % 2 ? [RIGHT_FIVE, LEFT_FIVE] : [LEFT_FIVE, RIGHT_FIVE]
      const place = Math.floor(ctx.random() * still.length)
      const held = still[place]
      const hold = [held]
      // The two are struck together, so the detector has to be able to tell them apart.
      let at = pick(ctx, moving.flatMap((n, i) => (MASKED.has(Math.abs(n.midi - held.midi)) ? [] : [i])))
      const struck = [{ note: held, finger: fiveFingers(place, handOf(still)) }, { note: moving[at], finger: fiveFingers(at, handOf(moving)) }]
        .sort((a, b) => a.note.midi - b.note.midi)
      steps.push({ notes: struck.map((s) => s.note), hold, fingers: struck.map((s) => s.finger) })
      for (let i = 1; i < HELD_STEPS; i++) {
        at = wander(ctx, moving, at)
        steps.push({ notes: [moving[at]], hold, fingers: [fiveFingers(at, handOf(moving))] })
      }
    }
    return { key: 'C', steps }
  },
}

/** Where a hand can rest: some neighbouring notes of a key, and which of them are the first or fifth note of that key. */
interface Place { key: KeyName; pool: Note[]; home: number[] }

/** Lowest and highest notes to sight-read: from the ledger line of middle C, or that far past the staff on the other side. */
const SIGHT_RANGE = { treble: [note('C4').midi, note('G5').midi], bass: [note('F2').midi, note('C4').midi] }
/** Starting on the first or fifth note. Always with a note the signature changes, if there is one. */
function placesFor(ctx: Context, key: KeyName, size: number, clef: 'treble' | 'bass'): Place[] {
  const [lowest, highest] = SIGHT_RANGE[clef]
  const tonic = tonicLetter(key)
  const ends = [tonic, (tonic + 4) % 7]
  return ends.flatMap((letter) => [2, 3, 4, 5].map((octave) => notesIn(key, letter, octave, size)))
    .filter((pool) => pool[0].midi >= lowest && pool.at(-1)!.midi <= highest && fits(ctx, pool))
    .filter((pool) => !Object.keys(signature[key]).length || pool.some((n) => n.alter))
    .map((pool) => ({ key, pool, home: pool.flatMap((n, i) => (ends.includes(n.letter) ? [i] : [])) }))
}

/** How likely each move is: mostly steps, as in real music. */
const MOVES: Record<'skips' | 'leaps', [size: number, share: number][]> = {
  skips: [[1, 0.78], [2, 0.22]],
  leaps: [[1, 0.68], [2, 0.24], [3, 0.05], [4, 0.03]],
}
/** Beyond this, a move is a leap, and the line turns back by a step. */
const SKIP = 2

/** A line with the shapes of real music, as places in the pool. */
function melody(ctx: Context, { pool, home }: Place, moves: [number, number][]): number[] {
  const line = [pick(ctx, home)]
  const inside = (i: number) => i >= 0 && i < pool.length
  while (line.length < ctx.length) {
    const at = line.at(-1)!
    const moved = line.length > 1 ? at - line.at(-2)! : 0
    if (Math.abs(moved) > SKIP) {
      line.push(at - Math.sign(moved))
      continue
    }
    // Now and then, the last three notes again, a step higher or lower.
    const way = ctx.random() < 0.5 ? 1 : -1
    const again = line.slice(-3).map((i) => i + way)
    if (again.length === 3 && ctx.random() < 0.2 && again.every(inside) && again[0] !== at && Math.abs(again[0] - at) <= SKIP) {
      line.push(...again)
      continue
    }
    // Missed notes come up a little more, but not so much that the line stops sounding like music.
    const choices = moves.flatMap(([size, share]) => [at + size, at - size].filter(inside).map((to) => ({ to, share: share * (1 + ctx.weight(pool[to].midi) / 8) })))
    let r = ctx.random() * choices.reduce((sum, c) => sum + c.share, 0)
    line.push((choices.find((c) => (r -= c.share) < 0) ?? choices[0]).to)
  }
  return line.slice(0, ctx.length)
}

/** About as many notes as fit on one line of music. */
const ON_A_LINE = 10

const sight = (id: string, name: string, blurb: string, size: number, moves: [number, number][], clef: 'treble' | 'bass' = 'treble'): Lesson => ({
  id, group: 'sight', name, blurb, clef, keyed: true,
  generate: (ctx) => {
    const byKey = (ctx.key ? [ctx.key] : SIGHT_KEYS).map((key) => placesFor(ctx, key, size, clef)).filter((places) => places.length)
    if (!byKey.length) return null
    const place = pick(ctx, pick(ctx, byKey))
    const { key, pool, home } = place
    const plain = !Object.keys(signature[key]).length
    // End at home, and use the signature on every line, or there would be nothing to remember.
    const good = (line: number[]) => home.includes(line.at(-1)!)
      && (plain || line.every((_, i) => i % ON_A_LINE !== 0 || line.slice(i, i + ON_A_LINE).some((n) => pool[n].alter)))
    let line = melody(ctx, place, moves)
    for (let tries = 0; !good(line) && tries < 500; tries++) line = melody(ctx, place, moves)
    return { key, steps: line.map((i) => ({ notes: [pool[i]] })) }
  },
})

/** The first five notes of a key, up and down so that its sound is heard, then mixed, and home again. */
const fiveInKey: Lesson = {
  id: 'five-finger-keys', group: 'sight', name: 'Five-finger patterns in a key',
  blurb: 'Start on the key note, up and down, then mixed, right hand', clef: 'treble', keyed: true,
  generate: (ctx) => {
    const [lowest, highest] = SIGHT_RANGE.treble
    const hands = (ctx.key ? [ctx.key] : SIGHT_KEYS).flatMap((key) =>
      [4, 5].map((octave) => ({ key, pool: notesIn(key, tonicLetter(key), octave, 5) }))
        .filter(({ pool }) => pool[0].midi >= lowest && pool[4].midi <= highest && fits(ctx, pool)).slice(0, 1))
    if (!hands.length) return null
    const { key, pool } = pick(ctx, hands)
    // A test's section is short, so there it is mostly up and down.
    const line = [0, 1, 2, 3, 4, 3, 2, 1, 0].slice(0, ctx.length)
    // With room for only one more note after that, home is already the end.
    while (line.length < ctx.length && (line.at(-1) || ctx.length - line.length > 1)) {
      const [at, left] = [line.at(-1)!, ctx.length - line.length]
      // Two places at most in each move, so turn for home in time. The last move can't be a repeat of the key note.
      const next = [-2, -1, -1, 1, 1, 2].map((m) => at + m).filter((to) => pool[to] && to <= (left - 1) * 2 && (left !== 2 || to > 0))
      line.push(left === 1 ? 0 : pick(ctx, next))
    }
    return { key, steps: line.map((at) => ({ notes: [pool[at]], fingers: [fiveFingers(at, 'right')] })) }
  },
}

const accidentals = ['C#3', 'Eb3', 'F#3', 'Ab3', 'Bb3', 'C#4', 'Eb4', 'F#4', 'G#4', 'Ab4', 'Bb4', 'C#5', 'D#5', 'Eb5'].map(note)

export const lessons: Lesson[] = [
  reading('first-notes', 'First five notes', 'C to G, right hand', 'treble', white('C4', 'G4')),
  reading('treble', 'Treble staff', 'Every line and space, right hand', 'treble', white('E4', 'F5')),
  reading('first-bass', 'First bass notes', 'C to G, left hand', 'bass', white('C3', 'G3')),
  reading('bass', 'Bass staff', 'Every line and space, left hand', 'bass', white('G2', 'A3')),
  reading('grand', 'Both staves', 'Switch between hands as you read', 'grand', white('G2', 'F5')),
  reading('ledger', 'Ledger lines', 'Notes above, below and between the staves', 'grand',
    [...white('C2', 'F2'), ...white('B3', 'D4'), ...white('G5', 'C6')]),
  reading('accidentals', 'Sharps and flats', 'Black keys on both staves', 'grand', [...accidentals, ...white('F3', 'A4')]),
  chords('major', 'Major triads', 'Root position, right hand', 'treble', ['C4', 'D4', 'Eb4', 'E4', 'F4', 'G4', 'A4', 'Bb4'], ['major']),
  chords('minor', 'Minor triads', 'Root position, right hand', 'treble', ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4'], ['minor']),
  chords('left-triads', 'Left-hand triads', 'Major and minor on the bass staff', 'bass', ['C3', 'D3', 'E3', 'F3', 'G3'], ['major', 'minor']),
  chords('inversions', 'Inversions', 'The same chords in a different order', 'treble', ['C4', 'D4', 'E4', 'F4', 'G4'], ['major', 'minor'], [0, 1, 2]),
  switching,
  progression,
  chords('sevenths', 'Seventh chords', 'Four notes that want to resolve', 'treble', ['C4', 'D4', 'E4', 'F4', 'G4', 'A4'], ['dom7']),
  broken,
  stepOrSkip('steps-skips-right', 'Step or skip', 'One note, then the next: a 2nd or a 3rd, right hand', 'treble', white('C4', 'C5')),
  stepOrSkip('steps-skips-left', 'Step or skip, left hand', 'One note, then the next: a 2nd or a 3rd', 'bass', white('C3', 'C4')),
  interval('seconds-thirds', 'Steps and skips together', '2nds and 3rds, both notes at once', [2, 3]),
  interval('fourths-fifths', '4ths and 5ths', 'Open sounds, wider reach', [4, 5]),
  interval('intervals-left', 'Left-hand intervals', '2nds to 5ths on the bass staff', [2, 3, 4, 5], 'bass'),
  interval('intervals', 'All intervals', 'Anything from a 2nd to a 7th', [2, 3, 4, 5, 6, 7]),
  fiveFinger('five-finger', 'Five-finger patterns', 'Steps and skips without moving your right hand', RIGHT_FIVE),
  fiveFinger('five-finger-left', 'Five-finger patterns, left hand', 'Steps and skips without moving your left hand', LEFT_FIVE),
  scaleLesson('c-major', 'C major', 'Right hand, one octave', 'treble', 'C', 'C4'),
  scaleLesson('c-major-left', 'C major, left hand', 'One octave on the bass staff', 'bass', 'C', 'C3'),
  scaleLesson('g-major', 'G major', 'One sharp', 'treble', 'G', 'G4'),
  scaleLesson('f-major', 'F major', 'One flat', 'treble', 'F', 'F4'),
  scaleLesson('d-major', 'D major', 'Two sharps', 'treble', 'D', 'D4'),
  scaleLesson('a-minor', 'A harmonic minor', 'Listen for the raised G', 'treble', 'Am', 'A4', 'harmonicMinor'),
  fiveInKey,
  sight('sight-five', 'Five notes in a key', 'Mostly steps, right hand', 5, MOVES.skips),
  sight('sight-five-left', 'Five notes in a key, left hand', 'Mostly steps, on the bass staff', 5, MOVES.skips, 'bass'),
  sight('sight-octave', 'One octave in a key', 'Steps, skips and a few leaps, right hand', 8, MOVES.leaps),
  echo,
  alternating,
  together,
  contrary,
  chordMelody,
  holding,
]

export const describe = (step: Step) => step.label ?? step.notes.map(fullName).join(' + ')

/** An example that is the same every time, for previews. Null when the lesson needs more keys than the range has. */
export function sample(lesson: Lesson, range: Range, key?: KeyName): Exercise | null {
  let seed = [...lesson.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7)
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return lesson.generate({ random, length: 10, weight: () => 0, range, key })
}
