/** Sight reading with each note hidden when its turn comes, so the eyes have to be on the next one. */

/**
 * The step after `index` is on the line in view, from `start` up to `end`, so it can be read before its turn.
 * Asked as a step ends, because the line turns a moment later: fast playing can reach the new line's second note unseen.
 */
export const canReadNext = (index: number, start: number, end: number) => index + 1 > start && index + 1 < end

interface Now {
  readAhead: boolean
  /** The step could be read before its turn. */
  ahead: boolean
  /** It starts the line, perhaps only since a resize. */
  first: boolean
  mistakes: number
  showKeys: boolean
  /** Paused, or not listening. */
  away: boolean
}
/** Whether to hide the current step. Never one the player hasn't had a chance to read, or needs to see again. */
export const isHidden = ({ readAhead, ahead, first, mistakes, showKeys, away }: Now) =>
  readAhead && ahead && !first && !mistakes && !showKeys && !away
