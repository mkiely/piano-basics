import type { Range } from '../piano.ts'
import { pick, pickByShare } from './chance.ts'
import { chordFingers, fiveFinger as fiveFingers, scaleFingers, type Hand } from './fingering.ts'
import { notesIn, SIGHT_KEYS, signature, tonicLetter, type KeyName } from './signatures.ts'
import { chord, chordInWords, fullName, midiOf, note, ORDINAL, position, scale, transpose, whiteKeys, type Note, type Quality, type ScaleKind, type StaffName } from './theory.ts'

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
  /** The staff each of `notes` is written on, where a hand may cross middle C. Without it, notes go by pitch. */
  staves?: StaffName[]
  /** Those of `notes` that can't be confirmed by ear, so they are drawn but not checked. At least one other always is. */
  unchecked?: Note[]
  /** The number of the bar that starts here. */
  bar?: number
}
/** What the detector listens for. */
export const checked = ({ notes, unchecked }: Step) => (unchecked ? notes.filter((n) => !unchecked.includes(n)) : notes)
/** Notes that may sound without being checked. The detector is told about them, so that it doesn't call them mistakes. */
export const alsoSounding = ({ hold = [], unchecked = [] }: Step) => [...hold, ...unchecked]
export type Clef = StaffName | 'grand'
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
  { id: 'away', name: 'Away from the piano', blurb: 'Sight reading with a button for each note, and no microphone' },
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
  /** The only keys a `keyed` lesson has, instead of all those for sight reading. In any other, it picks one of these. */
  keys?: KeyName[]
  /** Written in a key that the lesson picks. In lessons with neither this nor `keyed`, an empty signature doesn't mean C major. */
  inKey?: true
  /** Played aloud in phrases of `PHRASE` notes, to be played back. Only the first note of each is on the staff. */
  byEar?: true
  /** Answered on buttons, without a piano, so it isn't part of the learning path and the player's keyboard doesn't matter. */
  away?: true
  /** Null when the player's keyboard has too few of the keys this lesson needs. Only the range decides that, and the key if there is a choice. */
  generate: (ctx: Context) => Exercise | null
}

/** Whether they ask for the same keys. */
export const same = (a: Step | undefined, b: Step) => !!a && a.notes.map((n) => n.midi).join() === b.notes.map((n) => n.midi).join()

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

export const fits = ({ range }: Context, notes: Note[]) => notes.every((n) => n.midi >= range.low && n.midi <= range.high)
/** Fewer different notes or chords than these would be too repetitive. */
const FEWEST_NOTES = 5
const FEWEST_CHORDS = 4

const reading = (id: string, name: string, blurb: string, clef: Clef, pool: Note[]): Lesson => ({
  id, group: 'reading', name, blurb, clef,
  generate: (ctx) => {
    const playable = pool.filter((n) => fits(ctx, [n]))
    if (playable.length < FEWEST_NOTES) return null
    // Reading across both staves needs notes on both.
    if (clef === 'grand' && new Set(playable.map((n) => n.midi >= 60)).size < 2) return null
    const choices = playable.map((note) => ({ note, share: 1 + ctx.weight(note.midi) }))
    return { key: 'C', steps: fill(ctx.length, () => ({ notes: [pickByShare(ctx.random, choices).note] })) }
  },
})

/** `within` leaves out shapes that go too far past the staff. */
const chords = (id: string, name: string, blurb: string, clef: Clef, roots: string[], qualities: Quality[], inversions = [0], within?: Range): Lesson => ({
  id, group: 'chords', name, blurb, clef,
  generate: (ctx) => {
    const playable = everyChord(roots, qualities, inversions).filter((c) => fits(ctx, c.notes) && (!within || fits({ ...ctx, range: within }, c.notes)))
      .map((c) => fingered(c, clef === 'bass' ? 'left' : 'right'))
    if (playable.length < FEWEST_CHORDS) return null
    return { key: 'C', steps: fill(chordCount(ctx), () => pick(ctx.random, playable)) }
  },
})
const everyChord = (roots: string[], qualities: Quality[], inversions = [0]) =>
  roots.flatMap((r) => qualities.flatMap((q) => inversions.map((i) => chord(note(r), q, i))))

const TRIADS: [number, Quality][] = [[0, 'major'], [1, 'minor'], [3, 'major'], [4, 'major'], [5, 'minor']]

const progression: Lesson = {
  id: 'progressions', group: 'chords', name: 'Chords in a key',
  blurb: 'Common chords in C, G or F, moving as little as possible', clef: 'treble', inKey: true,
  generate: (ctx) => {
    const keys = (['C', 'G', 'F'] as const).map((key) => {
      const degrees = scale(note(`${key}3`), 'major')
      const voicings = TRIADS.map(([degree, quality]) =>
        [0, 1].flatMap((up) => [0, 1, 2].map((inversion) => ({ inversion, ...chord(transpose(degrees[degree], up * 7, up * 12), quality, inversion) })))
          .filter((v) => v.notes[0].midi >= 59 && v.notes[0].midi <= 69 && fits(ctx, v.notes)))
      return { key, home: voicings[0].find((v) => v.inversion === 0), triads: voicings.filter((v) => v.length > 0) }
    }).filter((k) => k.home && k.triads.length >= FEWEST_CHORDS)
    if (!keys.length) return null
    const { key, home, triads } = pick(ctx.random, keys)
    return {
      key,
      steps: fill(chordCount(ctx), (previous) => {
        // Start on the home chord, then move to the nearest shape of each one.
        const { notes, label } = previous
          ? [...pick(ctx.random, triads)].sort((a, b) => Math.abs(a.notes[0].midi - previous.notes[0].midi) - Math.abs(b.notes[0].midi - previous.notes[0].midi))[0]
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

const broken = (id: string, name: string, blurb: string, hand: Hand, roots: string[]): Lesson => ({
  id, group: 'chords', name, blurb, clef: hand === 'left' ? 'bass' : 'treble',
  generate: (ctx) => {
    const playable = everyChord(roots, ['major', 'minor']).filter((c) => fits(ctx, c.notes))
    if (playable.length < FEWEST_CHORDS) return null
    const steps: Step[] = []
    while (steps.length < ctx.length) {
      const pattern = spread(pick(ctx.random, playable), [0, 1, 2, 1], hand)
      if (!same(steps.at(-1), pattern[0])) steps.push(...pattern)
    }
    return { key: 'C', steps }
  },
})
/** A chord's notes one at a time, in the order of `places`. Its name goes on the first. */
const spread = ({ notes, label }: Step, places: number[], hand: Hand) =>
  places.map((place, i): Step => ({ notes: [notes[place]], label: i === 0 ? label : undefined, fingers: [chordFingers(notes, hand)![place]] }))

/**
 * Home and the two chords that lead back to it, as I, IV and V7. The usual shapes keep the hand nearly still: IV shares a note with home,
 * and V7 leaves out its fifth. In the first octave the player's keyboard has.
 */
function homeChords(ctx: Context, hand: Hand): { key: KeyName; chords: Step[] }[] {
  const tonics = { right: { C: [4, 5], G: [4, 3], F: [4, 3] }, left: { C: [3, 2], G: [2, 3], F: [3, 2] } }[hand]
  return (['C', 'G', 'F'] as const).flatMap((key) =>
    tonics[key].map((octave) => {
      const home = note(key + octave)
      const seventh = chord(transpose(home, -3, -5), 'dom7', 1)
      const fifth = position(home) + 1
      return { key, chords: [chord(home, 'major'), chord(transpose(home, -4, -7), 'major', 2), { ...seventh, notes: seventh.notes.filter((n) => position(n) !== fifth) }].map((c) => fingered(c, hand)) }
    }).filter(({ chords }) => fits(ctx, chords.flatMap((c) => c.notes))).slice(0, 1))
}
/** Which of the three chords to play, always leaving home and coming back. Three at least. */
function aroundHome(ctx: Context, count: number): number[] {
  const order = [0]
  while (order.length < count) {
    const left = count - order.length
    // Never one chord short of the end, since each way back takes two or three.
    const ways = [[1, 2, 0], [1, 0], [2, 0]].filter((way) => way.length <= left && left - way.length !== 1)
    // The whole sequence comes first when there is room.
    order.push(...(order.length === 1 && ways[0].length === 3 ? ways[0] : pick(ctx.random, ways)))
  }
  return order
}

const cadence = (id: string, name: string, hand: Hand): Lesson => ({
  id, group: 'chords', name, blurb: `The chords I, IV and V7, and home again, ${hand} hand`, clef: hand === 'left' ? 'bass' : 'treble', inKey: true,
  generate: (ctx) => {
    const places = homeChords(ctx, hand)
    if (!places.length) return null
    const { key, chords } = pick(ctx.random, places)
    return { key, steps: aroundHome(ctx, chordCount(ctx)).map((i) => chords[i]) }
  },
})

const accompaniment: Lesson = {
  id: 'accompaniment', group: 'chords', name: 'Accompaniment patterns',
  blurb: 'I, IV and V7 one note at a time, left hand, as under a tune', clef: 'bass', inKey: true,
  generate: (ctx) => {
    const places = homeChords(ctx, 'left')
    if (!places.length) return null
    const { key, chords } = pick(ctx.random, places)
    // Low, high, middle, high is called an Alberti bass. The other goes up and back.
    const pattern = pick(ctx.random, [[0, 2, 1, 2], [0, 1, 2, 1]])
    return { key, steps: aroundHome(ctx, Math.max(3, Math.ceil(ctx.length / pattern.length))).flatMap((i) => spread(chords[i], pattern, 'left')) }
  },
}

/** Notes in each phrase of a lesson played by ear. */
export const PHRASE = 3

const interval = (id: string, name: string, blurb: string, sizes: number[], clef: StaffName = 'treble'): Lesson => ({
  id, group: 'intervals', name, blurb, clef,
  generate: (ctx) => {
    const pool = (clef === 'bass' ? whiteKeys('G2', 'B3') : whiteKeys('C4', 'G5')).filter((n) => fits(ctx, [n]))
    const bySize = sizes.map((size) => pool.slice(size - 1).map((high, i): Step => ({ notes: [pool[i], high], label: ORDINAL[size] })))
    // Every size the lesson promises has to be there, with some variety.
    if (bySize.some((pairs) => pairs.length < 2)) return null
    return { key: 'C', steps: fill(chordCount(ctx), () => pick(ctx.random, pick(ctx.random, bySize))) }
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
      const by = pick(ctx.random, [-2, -1, 1, 2].filter((m) => pool[from + m]))
      const first: Step = { notes: [pool[from]] }
      if (!same(steps.at(-1), first)) steps.push(first, { notes: [pool[from + by]], label: ORDINAL[Math.abs(by) + 1] })
    }
    return { key: 'C', steps }
  },
})

// An upper note that sits on a harmonic of the lower one can't be told apart from it by ear.
export const MASKED = new Set([12, 19, 24, 28, 31, 34, 36])
/** Those of some notes struck together that can't be confirmed, because of a lower one. */
export const maskedIn = (notes: Note[]) => notes.filter((n) => notes.some((low) => MASKED.has(n.midi - low.midi)))
/** How well two notes sound together, by the half steps between them without whole octaves: thirds and sixths best. */
const BLEND: Record<number, number> = { 3: 5, 4: 5, 7: 3, 8: 5, 9: 5 }
const blend = (a: Note, b: Note) => BLEND[Math.abs(a.midi - b.midi) % 12] ?? 0
/**
 * A place in `pool` to strike together with `other`: never a clash, and always a pair that can be told apart.
 * Any five white keys in a row have a third or a sixth to every white key, so there is always one.
 */
const blending = (ctx: Context, pool: Note[], other: Note) =>
  pickByShare(ctx.random, pool.flatMap((n, at) => (blend(n, other) && !MASKED.has(Math.abs(n.midi - other.midi)) ? [{ at, share: blend(n, other) }] : []))).at
const together: Lesson = {
  id: 'together', group: 'coordination', name: 'Hands together', blurb: 'One note in each hand, on both staves', clef: 'grand',
  generate: (ctx) => {
    const left = whiteKeys('G2', 'A3').filter((n) => fits(ctx, [n]))
    const right = whiteKeys('C4', 'F5').filter((n) => fits(ctx, [n]))
    if (Math.min(left.length, right.length) < FEWEST_NOTES) return null
    return {
      key: 'C',
      steps: fill(chordCount(ctx), () => {
        const low = pick(ctx.random, left)
        return { notes: [low, right[blending(ctx, right, low)]] }
      }),
    }
  },
}

const scaleLesson = (id: string, name: string, blurb: string, clef: Clef, key: KeyName, tonics: string[], kind: ScaleKind = 'major'): Lesson => ({
  id, group: 'scales', name, blurb, clef, inKey: true,
  generate: (ctx) => {
    // The first place that the keyboard has room for.
    const up = tonics.map((tonic) => scale(note(tonic), kind)).find((notes) => fits(ctx, notes))
    if (!up) return null
    const fingers = scaleFingers(up[0], clef === 'bass' ? 'left' : 'right')
    const steps = up.map((n, i): Step => ({ notes: [n], fingers: fingers && [fingers[i]] }))
    return { key, steps: [...steps, ...steps.slice(0, -1).reverse()] }
  },
})

/** Move a step or a skip away from place `at`, staying in the pool. `suits` must allow at least one of the notes in reach. */
const wander = (ctx: Context, pool: Note[], at: number, suits: (n: Note) => boolean = () => true) =>
  at + pick(ctx.random, [-2, -1, -1, 1, 1, 2].filter((m) => pool[at + m] && suits(pool[at + m])))

// Five keys under each hand, neither hand moving.
const LEFT_FIVE = whiteKeys('C3', 'G3')
const RIGHT_FIVE = whiteKeys('C4', 'G4')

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

/** Only the middle note tells major from minor, and it isn't on the staff until it has been played. */
const majorMinor: Lesson = {
  id: 'major-minor-ear', group: 'ear', name: 'Major or minor?', blurb: 'Hear a chord one note at a time, then play it back. The middle note decides', clef: 'treble', byEar: true,
  generate: (ctx) => {
    const roots = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4'].map((root) => (['major', 'minor'] as const).map((quality) => chord(note(root), quality)))
      .filter((pair) => pair.every((c) => fits(ctx, c.notes)))
    if (roots.length < 2) return null
    const steps: Step[] = []
    while (steps.length < ctx.length) {
      const { notes, label } = pick(ctx.random, pick(ctx.random, roots))
      const root: Step = { notes: [notes[0]] }
      // The name would give the answer away, so it goes on the last note.
      if (!same(steps.at(-PHRASE), root) && !same(steps.at(-1), root)) steps.push(...notes.map((n, i) => ({ notes: [n], label: i === PHRASE - 1 ? label : undefined, fingers: [chordFingers(notes, 'right')![i]] })))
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
    const keys = whiteKeys('B2', 'B4')
    const places = THUMBS.map(([left, right]) => {
      const from = (name: string) => keys.findIndex((n) => n.midi === midiOf(name))
      return [0, 1, 2, 3, 4].map((finger): Step => ({ notes: [keys[from(left) - finger], keys[from(right) + finger]], fingers: [finger + 1, finger + 1] }))
    }).filter((place) => fits(ctx, place.flatMap((s) => s.notes)))
    if (!places.length) return null
    const place = pick(ctx.random, places)
    const steps = [place[0]]
    while (steps.length < chordCount(ctx)) {
      const reach = pick(ctx.random, [2, 3, 4])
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
      const { notes: hold, label } = (last = pick(ctx.random, shapes.filter((s) => s !== last)))
      steps.push(fingered({ notes: hold, label, hold }, 'left'))
      // Start and end on notes of the chord, so the two hands sound right together. The note between may clash in passing.
      const inChord = (n: Note) => hold.some((h) => h.letter === n.letter)
      let at = pick(ctx.random, RIGHT_FIVE.flatMap((n, i) => (inChord(n) ? [i] : [])))
      for (let i = 1; i < HELD_STEPS; i++) {
        if (i > 1) at = wander(ctx, RIGHT_FIVE, at, i === HELD_STEPS - 1 ? inChord : undefined)
        steps.push({ notes: [RIGHT_FIVE[at]], hold, fingers: [fiveFingers(at, 'right')] })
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
      let at = blending(ctx, moving, held)
      const struck = [{ note: held, finger: fiveFingers(place, handOf(still)) }, { note: moving[at], finger: fiveFingers(at, handOf(moving)) }]
        .sort((a, b) => a.note.midi - b.note.midi)
      steps.push({ notes: struck.map((s) => s.note), hold, fingers: struck.map((s) => s.finger) })
      // Notes may clash with the held one in passing, but the last one settles.
      const settled = (n: Note) => n.letter === held.letter || blend(n, held) > 0
      for (let i = 1; i < HELD_STEPS; i++) {
        at = wander(ctx, moving, at, i === HELD_STEPS - 1 ? settled : undefined)
        steps.push({ notes: [moving[at]], hold, fingers: [fiveFingers(at, handOf(moving))] })
      }
    }
    return { key: 'C', steps }
  },
}

/** The keys of the scale and chord drills for two hands. */
const DRILL_KEYS: KeyName[] = ['C', 'F', 'Am']
const kindOf = (key: KeyName): ScaleKind => (key.endsWith('m') ? 'naturalMinor' : 'major')
/** What each hand strikes at once, on its own staff however high or low it goes. */
const bothHands = (left: Note[], right: Note[], fingers: number[], label?: string): Step => {
  const notes = [...left, ...right]
  const unchecked = maskedIn(notes)
  return { notes, label, fingers, staves: [...left.map(() => 'bass' as const), ...right.map(() => 'treble' as const)], ...(unchecked.length && { unchecked }) }
}
/** A drill in the chosen key, or in any of its keys that the keyboard has room for. */
const drill = (id: string, name: string, blurb: string, make: (ctx: Context, key: KeyName) => Step[] | undefined): Lesson => ({
  id, group: 'coordination', name, blurb, clef: 'grand', keyed: true, keys: DRILL_KEYS,
  generate: (ctx) => {
    const made = (ctx.key && DRILL_KEYS.includes(ctx.key) ? [ctx.key] : DRILL_KEYS).flatMap((key) => {
      const steps = make(ctx, key)
      return steps ? [{ key, steps }] : []
    })
    return made.length ? pick(ctx.random, made) : null
  },
})

/** Out and back. `octaves` has places for the left hand's key note in each key, the best first. */
const scaleDrill = (id: string, name: string, blurb: string, octaves: Record<string, number[]>, hands: (tonic: Note, kind: ScaleKind) => Step[]): Lesson =>
  drill(id, name, blurb, (ctx, key) => {
    const up = octaves[key].map((octave) => hands(note(key[0] + octave), kindOf(key))).find((steps) => fits(ctx, steps.flatMap((s) => s.notes)))
    return up && [...up, ...up.slice(0, -1).reverse()]
  })
const octaveUp = (n: Note) => transpose(n, 7, 12)

const scaleTogether = scaleDrill('scale-together', 'Scales, hands together', 'The same notes in both hands, an octave apart', { C: [3], F: [3], Am: [2, 3] }, (tonic, kind) => {
  const [left, right] = [scaleFingers(tonic, 'left')!, scaleFingers(tonic, 'right')!]
  return scale(tonic, kind).map((n, i) => bothHands([n], [octaveUp(n)], [left[i], right[i]]))
})
/** From one shared key, every pair but the last can be told apart. An octave between the hands at the start would hide more of them. */
const scaleApart = scaleDrill('scale-apart', 'Scales, opposite directions', 'Both thumbs on one key, then out and back', { C: [4], F: [4], Am: [3, 4] }, (tonic, kind) => {
  const down = scale(transpose(tonic, -7, -12), kind).reverse()
  const [left, right] = [[...scaleFingers(tonic, 'left')!].reverse(), scaleFingers(tonic, 'right')!]
  return scale(tonic, kind).map((n, i) => bothHands([down[i]], [n], [left[i], right[i]]))
})
const scaleTenths = scaleDrill('scale-tenths', 'Scales, a tenth apart', 'The right hand starts on the third note', { C: [3], F: [2, 3], Am: [2, 3] }, (tonic, kind) => {
  const up = scale(tonic, kind)
  const [left, right] = [scaleFingers(tonic, 'left')!, scaleFingers(tonic, 'right')!]
  // Each key keeps its finger, so the right hand joins its usual pattern on the third note.
  return up.map((n, i) => bothHands([n], [octaveUp(i + 2 < 7 ? up[i + 2] : octaveUp(up[i - 5]))], [left[i], right[(i + 2) % 7]]))
})

/**
 * I, IV and V in the right hand, over two notes of each in the left: the root with the note `span` letters above it, where the
 * lowest root is `lowest` or above. The right hand always has the third at the bottom, which keeps it clear of the left and is what tells the
 * chord by ear. Minor keys have a major V, as is usual.
 */
const chordDrill = (id: string, name: string, blurb: string, span: number, lowest: number): Lesson =>
  drill(id, name, blurb, (ctx, key) => {
    const minor = key.endsWith('m')
    const degrees = scale(note(`${key[0]}2`), kindOf(key))
    const chords = [0, 3, 4].flatMap((degree) => {
      const low = degrees[degree]
      const quality = minor && degree !== 4 ? 'minor' : 'major'
      return [transpose(low, -7, -12), low, octaveUp(low)].filter((root) => root.midi >= lowest).map((root) => {
        const left = [root, span === 7 ? octaveUp(root) : chord(root, quality).notes[2]]
        const right = chord(octaveUp(root), quality, 1).notes
        return bothHands(left, right, [5, 1, ...chordFingers(right, 'right')!], chord(root, quality).label)
      }).filter((s) => fits(ctx, s.notes)).slice(0, 1)
    })
    return chords.length === 3 ? aroundHome(ctx, chordCount(ctx)).map((i) => chords[i]) : undefined
  })

/** Where a hand can rest: some neighbouring notes of a key, and which of them are the first or fifth note of that key. */
interface Place { key: KeyName; pool: Note[]; home: number[] }

/** Lowest and highest notes to sight-read: from the ledger line of middle C, or that far past the staff on the other side. */
const SIGHT_RANGE = { treble: [midiOf('C4'), midiOf('G5')], bass: [midiOf('F2'), midiOf('C4')] }
/** Starting on the first or fifth note. Always with a note the signature changes, if there is one. */
function placesFor(ctx: Context, key: KeyName, size: number, clef: StaffName): Place[] {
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
function melody(ctx: Context, { pool, home }: Place, moves: [number, number][], length = ctx.length): number[] {
  const line = [pick(ctx.random, home)]
  const inside = (i: number) => i >= 0 && i < pool.length
  while (line.length < length) {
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
    line.push(pickByShare(ctx.random, choices).to)
  }
  return line.slice(0, length)
}

/** About as many notes as fit on one line of music. */
const ON_A_LINE = 10

const sight = (id: string, name: string, blurb: string, size: number, moves: [number, number][], clef: StaffName = 'treble'): Lesson => ({
  id, group: 'sight', name, blurb, clef, keyed: true,
  generate: (ctx) => {
    const byKey = (ctx.key ? [ctx.key] : SIGHT_KEYS).map((key) => placesFor(ctx, key, size, clef)).filter((places) => places.length)
    if (!byKey.length) return null
    const place = pick(ctx.random, pick(ctx.random, byKey))
    const { key, pool, home } = place
    return readable(key, () => {
      const line = melody(ctx, place, moves)
      return { steps: line.map((i) => ({ notes: [pool[i]] })), atHome: home.includes(line.at(-1)!) }
    })
  },
})

/** Try again until the music ends at home and uses the signature on every line, or there would be nothing to remember. */
function readable(key: KeyName, attempt: () => { steps: Step[]; atHome: boolean }): Exercise {
  const plain = !Object.keys(signature[key]).length
  const good = ({ steps, atHome }: ReturnType<typeof attempt>) => atHome
    && (plain || steps.every((_, i) => i % ON_A_LINE !== 0 || steps.slice(i, i + ON_A_LINE).some((s) => s.notes.some((n) => n.alter))))
  let music = attempt()
  for (let tries = 0; !good(music) && tries < 500; tries++) music = attempt()
  return { key, steps: music.steps }
}

/** Where each hand can rest on five notes of the same key, on its own staff. */
function twoHands(ctx: Context): { key: KeyName; left: Place[]; right: Place[] } | null {
  const byKey = (ctx.key ? [ctx.key] : SIGHT_KEYS).map((key) => ({
    // Middle C is always drawn on the treble staff.
    left: placesFor(ctx, key, 5, 'bass').filter((p) => p.pool[4].midi < 60), right: placesFor(ctx, key, 5, 'treble').filter((p) => p.pool[0].midi >= 60), key,
  })).filter(({ left, right }) => left.length && right.length)
  return byKey.length ? pick(ctx.random, byKey) : null
}

/** Notes one hand plays before the other takes over. */
const TURN = 4
const sightGrand: Lesson = {
  id: 'sight-grand', group: 'sight', name: 'Both staves in a key', blurb: 'A few notes in one hand, then the other', clef: 'grand', keyed: true,
  generate: (ctx) => {
    const places = twoHands(ctx)
    if (!places) return null
    return readable(places.key, () => {
      const [left, right] = [pick(ctx.random, places.left), pick(ctx.random, places.right)]
      const order = ctx.random() < 0.5 ? [left, right] : [right, left]
      const turns = Array.from({ length: ctx.length }, (_, i) => Math.floor(i / TURN) % 2)
      // Each hand carries on where it stopped.
      const lines = order.map((place, hand) => melody(ctx, place, MOVES.skips, turns.filter((t) => t === hand).length))
      const next = [0, 0]
      const played = turns.map((hand) => ({ hand, at: lines[hand][next[hand]++] }))
      const last = played.at(-1)!
      return { steps: played.map(({ hand, at }) => ({ notes: [order[hand].pool[at]] })), atHome: order[last.hand].home.includes(last.at) }
    })
  },
}

const sightTogether: Lesson = {
  id: 'sight-together', group: 'sight', name: 'Hands together in a key', blurb: 'A note in each hand at the same time, mostly steps', clef: 'grand', keyed: true,
  generate: (ctx) => {
    const places = twoHands(ctx)
    if (!places) return null
    const { key } = places
    // Many pairs of key note and fifth can't be told apart, so the left hand may also begin and end on the third.
    const settles = (n: Note) => [0, 2, 4].includes((n.letter - tonicLetter(key) + 7) % 7)
    return readable(key, () => {
      // Some pairs of places can't both be home at once, so another try may choose others.
      const [left, right] = [pick(ctx.random, places.left), pick(ctx.random, places.right)]
      const upper = melody(ctx, right, MOVES.skips)
      const lower: number[] = []
      for (const high of upper) {
        const from = lower.at(-1)
        // Only notes that can be told apart. Two in five at most are ruled out, so there is always one, if not always near.
        const heard = left.pool.flatMap((n, i) => (MASKED.has(right.pool[high].midi - n.midi) ? [] : [i]))
        const near = from === undefined ? heard.filter((i) => settles(left.pool[i])) : heard.filter((i) => i !== from && Math.abs(i - from) <= SKIP)
        const choices = (near.length ? near : heard).map((to) => ({ to, share: BLEND[(right.pool[high].midi - left.pool[to].midi) % 12] ?? 1 }))
        lower.push(pickByShare(ctx.random, choices).to)
      }
      return { steps: upper.map((high, i) => ({ notes: [left.pool[lower[i]], right.pool[high]] })), atHome: right.home.includes(upper.at(-1)!) && [lower[0], lower.at(-1)!].every((i) => settles(left.pool[i])) }
    })
  },
}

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
    const { key, pool } = pick(ctx.random, hands)
    // A test's section is short, so there it is mostly up and down.
    const line = [0, 1, 2, 3, 4, 3, 2, 1, 0].slice(0, ctx.length)
    // With room for only one more note after that, home is already the end.
    while (line.length < ctx.length && (line.at(-1) || ctx.length - line.length > 1)) {
      const [at, left] = [line.at(-1)!, ctx.length - line.length]
      // Two places at most in each move, so turn for home in time. The last move can't be a repeat of the key note.
      const next = [-2, -1, -1, 1, 1, 2].map((m) => at + m).filter((to) => pool[to] && to <= (left - 1) * 2 && (left !== 2 || to > 0))
      line.push(left === 1 ? 0 : pick(ctx.random, next))
    }
    return { key, steps: line.map((at) => ({ notes: [pool[at]], fingers: [fiveFingers(at, 'right')] })) }
  },
}

/** A sight reading lesson to answer on buttons. The music is the same, in any place on the staff. */
const naming = (id: string, name: string, blurb: string, { clef, generate }: Lesson): Lesson => ({
  id, group: 'away', name, blurb, clef, keyed: true, away: true,
  generate: (ctx) => generate({ ...ctx, range: { low: 21, high: 108 } }),
})
/** Whether a lesson can go by at a tempo. What is played by ear or answered on buttons can't. */
export const canScroll = (lesson: Lesson) => !lesson.byEar && !lesson.away

const accidentals = ['C#3', 'Eb3', 'F#3', 'Ab3', 'Bb3', 'C#4', 'Eb4', 'F#4', 'G#4', 'Ab4', 'Bb4', 'C#5', 'D#5', 'Eb5'].map(note)

export const lessons: Lesson[] = [
  reading('first-notes', 'First five notes', 'C to G, right hand', 'treble', whiteKeys('C4', 'G4')),
  reading('treble', 'Treble staff', 'Every line and space, right hand', 'treble', whiteKeys('E4', 'F5')),
  reading('first-bass', 'First bass notes', 'C to G, left hand', 'bass', whiteKeys('C3', 'G3')),
  reading('bass', 'Bass staff', 'Every line and space, left hand', 'bass', whiteKeys('G2', 'A3')),
  reading('grand', 'Both staves', 'Switch between hands as you read', 'grand', whiteKeys('G2', 'F5')),
  reading('ledger', 'Ledger lines', 'Notes above, below and between the staves', 'grand',
    [...whiteKeys('C2', 'F2'), ...whiteKeys('B3', 'D4'), ...whiteKeys('G5', 'C6')]),
  reading('accidentals', 'Sharps and flats', 'Black keys on both staves', 'grand', [...accidentals, ...whiteKeys('F3', 'A4')]),
  chords('major', 'Major triads', 'Root position, right hand', 'treble', ['C4', 'D4', 'Eb4', 'E4', 'F4', 'G4', 'A4', 'Bb4'], ['major']),
  chords('minor', 'Minor triads', 'Root position, right hand', 'treble', ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4'], ['minor']),
  chords('left-triads', 'Left-hand triads', 'Major and minor on the bass staff', 'bass', ['C3', 'D3', 'E3', 'F3', 'G3'], ['major', 'minor']),
  chords('inversions', 'Inversions', 'The same chords in a different order', 'treble', ['C4', 'D4', 'E4', 'F4', 'G4'], ['major', 'minor'], [0, 1, 2]),
  chords('inversions-left', 'Left-hand inversions', 'The same chords in a different order, on the bass staff', 'bass',
    ['C2', 'D2', 'E2', 'F2', 'G2', 'A2', 'C3', 'D3', 'E3', 'F3', 'G3'], ['major', 'minor'], [0, 1, 2], { low: midiOf('G2'), high: midiOf('D4') }),
  switching,
  progression,
  chords('sevenths', 'Seventh chords', 'Four notes that want to resolve', 'treble', ['C4', 'D4', 'E4', 'F4', 'G4', 'A4'], ['dom7']),
  cadence('cadence', 'Home and away', 'right'),
  cadence('cadence-left', 'Home and away, left hand', 'left'),
  broken('broken', 'Broken chords', 'The same triads, one note at a time', 'right', ['C4', 'D4', 'E4', 'F4', 'G4', 'A4']),
  broken('broken-left', 'Broken chords, left hand', 'Triads one note at a time, on the bass staff', 'left', ['C3', 'D3', 'E3', 'F3', 'G3']),
  accompaniment,
  stepOrSkip('steps-skips-right', 'Step or skip', 'One note, then the next: a 2nd or a 3rd, right hand', 'treble', whiteKeys('C4', 'C5')),
  stepOrSkip('steps-skips-left', 'Step or skip, left hand', 'One note, then the next: a 2nd or a 3rd', 'bass', whiteKeys('C3', 'C4')),
  interval('seconds-thirds', 'Steps and skips together', '2nds and 3rds, both notes at once', [2, 3]),
  interval('fourths-fifths', '4ths and 5ths', 'Open sounds, wider reach', [4, 5]),
  interval('intervals-left', 'Left-hand intervals', '2nds to 5ths on the bass staff', [2, 3, 4, 5], 'bass'),
  interval('intervals', 'All intervals', 'Anything from a 2nd to a 7th', [2, 3, 4, 5, 6, 7]),
  fiveFinger('five-finger', 'Five-finger patterns', 'Steps and skips without moving your right hand', RIGHT_FIVE),
  fiveFinger('five-finger-left', 'Five-finger patterns, left hand', 'Steps and skips without moving your left hand', LEFT_FIVE),
  scaleLesson('c-major', 'C major', 'Right hand, one octave', 'treble', 'C', ['C4']),
  scaleLesson('c-major-left', 'C major, left hand', 'One octave on the bass staff', 'bass', 'C', ['C3']),
  scaleLesson('g-major', 'G major', 'One sharp', 'treble', 'G', ['G4']),
  scaleLesson('f-major', 'F major', 'One flat', 'treble', 'F', ['F4']),
  scaleLesson('d-major', 'D major', 'Two sharps', 'treble', 'D', ['D4']),
  scaleLesson('g-major-left', 'G major, left hand', 'One sharp, on the bass staff', 'bass', 'G', ['G2', 'G3']),
  scaleLesson('f-major-left', 'F major, left hand', 'One flat, on the bass staff', 'bass', 'F', ['F2', 'F3']),
  scaleLesson('d-major-left', 'D major, left hand', 'Two sharps, on the bass staff', 'bass', 'D', ['D3', 'D2']),
  scaleLesson('a-natural-minor', 'A natural minor', 'The white keys from A to A', 'treble', 'Am', ['A4'], 'naturalMinor'),
  scaleLesson('a-minor', 'A harmonic minor', 'Listen for the raised G', 'treble', 'Am', ['A4'], 'harmonicMinor'),
  scaleLesson('e-minor', 'E harmonic minor', 'One sharp, and a raised D', 'treble', 'Em', ['E4'], 'harmonicMinor'),
  scaleLesson('d-minor', 'D harmonic minor', 'One flat, and a raised C', 'treble', 'Dm', ['D4'], 'harmonicMinor'),
  fiveInKey,
  sight('sight-five', 'Five notes in a key', 'Mostly steps, right hand', 5, MOVES.skips),
  sight('sight-five-left', 'Five notes in a key, left hand', 'Mostly steps, on the bass staff', 5, MOVES.skips, 'bass'),
  sight('sight-octave', 'One octave in a key', 'Steps, skips and a few leaps, right hand', 8, MOVES.leaps),
  sight('sight-octave-left', 'One octave in a key, left hand', 'Steps, skips and a few leaps, on the bass staff', 8, MOVES.leaps, 'bass'),
  sightGrand,
  sightTogether,
  naming('name-treble', 'Name the notes, treble staff', 'Steps, skips and a few leaps within an octave', sight('', '', '', 8, MOVES.leaps)),
  naming('name-bass', 'Name the notes, bass staff', 'Steps, skips and a few leaps within an octave', sight('', '', '', 8, MOVES.leaps, 'bass')),
  naming('name-grand', 'Name the notes, both staves', 'A few notes on one staff, then the other', sightGrand),
  echo,
  majorMinor,
  alternating,
  together,
  contrary,
  scaleTogether,
  scaleApart,
  scaleTenths,
  chordMelody,
  holding,
  // Lower down, the ringing A of an F chord hides the D of a G chord every time.
  chordDrill('chords-fifths', 'Chords over fifths', "Right-hand chords, over the chord's bottom and top notes", 4, midiOf('A2')),
  chordDrill('chords-octaves', 'Chords over octaves', 'Right-hand chords, with an octave in the left hand', 7, midiOf('F2')),
]

/** Whether its exercises are in the key they give, so that it can be named. */
export const hasKey = ({ keyed, inKey }: Lesson) => !!(keyed || inKey)
/** The keys to choose from in a `keyed` lesson. */
export const keysOf = ({ keys }: Lesson) => keys ?? SIGHT_KEYS
/** Whether its notes can be hidden once read. A drill is about the hands, and what comes next is no surprise. */
export const canReadAhead = ({ keyed, away, keys }: Lesson) => !!keyed && !away && !keys

export const describe = (step: Step, inWords = false) => (inWords && step.label && chordInWords(step.label)?.join(' ')) || step.label || step.notes.map(fullName).join(' + ')

/** An example that is the same every time, for previews. Null when the lesson needs more keys than the range has. */
export function sample(lesson: Lesson, range: Range, key?: KeyName): Exercise | null {
  let seed = [...lesson.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7)
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return lesson.generate({ random, length: 10, weight: () => 0, range, key })
}
