import { isBlack } from './music/theory.ts'

/** The lowest and highest keys the player has, as MIDI numbers. */
export interface Range { low: number; high: number }

const BOTTOM = 21
const TOP = 108
/** Common keyboard sizes and their usual lowest key. */
export const SIZES: Record<number, number> = { 88: 21, 76: 28, 61: 36, 49: 36, 37: 48, 25: 48 }

/** Every key a keyboard of this size could start on. They all start on a white key. */
export const lowestKeys = (keys: number) =>
  Array.from({ length: TOP - keys + 2 - BOTTOM }, (_, i) => BOTTOM + i).filter((m) => !isBlack(m))

export function pianoRange({ keys, lowest }: { keys: number; lowest: number }): Range {
  // Saved separately, so make sure the two still fit together.
  const low = Math.min(lowest, TOP - keys + 1)
  return { low, high: low + keys - 1 }
}
