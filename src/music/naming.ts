/** Naming notes on buttons, for reading away from the piano. No browser APIs here. */
import { usesFlats, type KeyName } from './signatures.ts'
import { fromMidi, pitchName, position, type Note } from './theory.ts'

/** The twelve notes to choose from, going up from C. Always all of them, so that the buttons don't give the key signature away. */
export const choicesFor = (key: KeyName): Note[] => Array.from({ length: 12 }, (_, i) => fromMidi(60 + i, usesFlats(key)))

/** A button has no octave. */
export const isAnswer = (choice: Note, asked: Note) => choice.midi % 12 === asked.midi % 12

/** The chosen note in the octave nearest to the one asked for, to show it on the staff and say how far off it is. */
export function nearest(choice: Note, asked: Note): Note {
  const up = (((choice.midi - asked.midi) % 12) + 12) % 12
  return fromMidi(asked.midi + (up > 6 ? up - 12 : up), choice.alter < 0)
}

/** What to say about a wrong answer, given as `nearest` places it. Never the right one. */
export function hintFor(asked: Note, wrong: Note): string {
  const away = position(asked) - position(wrong)
  if (!away) return `Not ${pitchName(wrong)}. The letter is right, so check the sharps and flats.`
  const count = Math.abs(away)
  return `Not ${pitchName(wrong)}. Go ${count} ${count === 1 ? 'step' : 'steps'} ${away > 0 ? 'higher' : 'lower'}.`
}
