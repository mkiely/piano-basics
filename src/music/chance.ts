/** Choosing at random. Previews and worksheets repeat their numbers, so both of these use exactly one each time. */

export const pick = <T,>(random: () => number, items: readonly T[]) => items[Math.floor(random() * items.length)]

/** One of these, more often the larger its share. */
export function pickByShare<T extends { share: number }>(random: () => number, items: T[]): T {
  let left = random() * items.reduce((sum, { share }) => sum + share, 0)
  return items.find(({ share }) => (left -= share) < 0) ?? items[0]
}
