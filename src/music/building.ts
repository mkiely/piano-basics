/** Worked examples in words, for the theory pages on keys and scales. Made from the same rules as the notes, so they can't disagree. */
import { ORDER } from './harmony.ts'
import { keyTitle, signature, usesFlats, type KeyName } from './signatures.ts'
import { note, pitchName, scale, transpose, type Note } from './theory.ts'

/** Half steps between the notes of every major scale. */
export const MAJOR_STEPS = [2, 2, 1, 2, 2, 2, 1]
export const stepName = (halfSteps: number) => ['', 'half', 'whole'][halfSteps] ?? `${halfSteps} halves`

/** Eight letters in order from the starting note, before any of them is raised or lowered. */
export const plainLetters = (tonic: Note): Note[] =>
  Array.from({ length: 8 }, (_, i) => {
    if (i === 0 || i === 7) return transpose(tonic, i, i ? 12 : 0)
    const n = transpose(tonic, i, 0)
    return { ...n, alter: 0, midi: n.midi - n.alter }
  })

/** What to change in the plain letters, in the order it is found going up, and why. */
export function scaleFixes(tonic: Note): string[] {
  const plain = plainLetters(tonic)
  const right = scale(tonic, 'major')
  return right.slice(1).flatMap((n, i) => {
    if (n.midi === plain[i + 1].midi) return []
    const gap = plain[i + 1].midi - right[i].midi
    const is = ['', 'a half step', 'a whole step', 'three half steps'][gap]
    return [`${pitchName(right[i])} to ${pitchName(plain[i + 1])} is ${is}, but step ${i + 1} should be ${stepName(MAJOR_STEPS[i])}. So ${pitchName(plain[i + 1])} becomes ${pitchName(n)}.`]
  })
}

/** How to name a major key from its signature, one thought at a time. */
export function namingSteps(key: KeyName): string[] {
  const count = Object.keys(signature[key]).length
  if (!count) return ['There are no sharps or flats, so the key is C major.']
  const flats = usesFlats(key)
  const added = [...ORDER[flats ? 'flats' : 'sharps']].slice(0, count).map((l) => l + (flats ? '♭' : '♯'))
  const title = keyTitle(key)
  if (!flats) return [`The sharps, in order, are ${added.join(' ')}.`, `The last one is ${added.at(-1)}.`, `A half step up from ${added.at(-1)} is ${title.split(' ')[0]}, so the key is ${title}.`]
  if (count === 1) return ['There is only one flat, B♭, so there is no last but one.', 'This is the one to remember: the key is F major.']
  return [`The flats, in order, are ${added.join(' ')}.`, `The last one is ${added.at(-1)}, and the one before it is ${added.at(-2)}.`, `That is the name of the key: ${title}.`]
}

/** The major scales to build on the theory page. The page's examples are others. */
export const SCALE_TRIES = ['G', 'A', 'E', 'Eb'].map((n) => note(`${n}4`))
