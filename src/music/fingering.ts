/**
 * The usual fingers for shapes that have an accepted fingering, 1 to 5 from the thumb.
 * Scales follow the University of Miami chart (www.cs.miami.edu/~burt/music/finger-charts.html). Chords are the common teaching
 * for each inversion. Hands differ, so these are hints. The app can't tell which finger was used.
 */
import { position, type Note } from './theory.ts'

export type Hand = 'left' | 'right'

/** One octave upwards. Coming down uses the same fingers in reverse. */
const COMMON = { right: [1, 2, 3, 1, 2, 3, 4, 5], left: [5, 4, 3, 2, 1, 3, 2, 1] }
export function scaleFingers(tonic: Note, hand: Hand): number[] | undefined {
  if (tonic.alter !== 0) return undefined
  const letter = 'CDEFGAB'[tonic.letter]
  // The fourth finger takes B flat, so that the thumb doesn't land on a black key.
  if (letter === 'F' && hand === 'right') return [1, 2, 3, 4, 1, 2, 3, 4]
  // B major starts on another finger in the left hand.
  return letter === 'B' && hand === 'left' ? undefined : COMMON[hand]
}

/** Triads in any inversion, and seventh chords in root position. Undefined for any other shape. Notes go from low to high. */
export function chordFingers(notes: Note[], hand: Hand): number[] | undefined {
  const gaps = notes.slice(1).map((n, i) => position(n) - position(notes[i])).join()
  const fingers = {
    '2,2': { right: [1, 3, 5], left: [5, 3, 1] },
    '2,3': { right: [1, 2, 5], left: [5, 3, 1] },
    '3,2': { right: [1, 3, 5], left: [5, 2, 1] },
    // A seventh chord in first inversion without its fifth, such as B F G.
    '4,1': { right: [1, 4, 5], left: [5, 2, 1] },
    '2,2,2': { right: [1, 2, 3, 5], left: [5, 3, 2, 1] },
  }[gaps]
  return fingers?.[hand]
}

/** For a hand resting on five neighbouring white keys. `place` counts from the lowest. */
export const fiveFinger = (place: number, hand: Hand) => (hand === 'right' ? place + 1 : 5 - place)
