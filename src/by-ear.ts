/** Lessons played by ear: phrases of a few notes, heard first and then played back. */
import { PHRASE } from './music/lessons.ts'

/** The first step of the phrase that a step is in. */
export const phraseStart = (index: number) => index - (index % PHRASE)

interface Now { index: number;
  /** The keys are lit, so the note may as well be seen. */
  showKeys: boolean }
/** Whether a step's note is kept off the staff. The first of each phrase is always there, to start from. */
export const isUnheard = (at: number, { index, showKeys }: Now) => at % PHRASE > 0 && (at > index || (at === index && !showKeys))

const ORDER = ['first', 'second', 'third']
/** What to do now. The last phrase of a test may be short. */
export function askFor(index: number, total: number, first: string): string {
  const place = index % PHRASE
  const count = Math.min(PHRASE, total - phraseStart(index))
  if (place) return `Now the ${ORDER[place]} note`
  return count === 1 ? `Play it back: ${first}` : `Play the ${count} notes back, starting on ${first}`
}
