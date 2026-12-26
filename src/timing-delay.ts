import { readEntry, writeEntry } from './entries.ts'
import { isDelay } from './music/tapping.ts'

/** The delay learned for this device, in seconds. In an entry of its own, so that a backup never takes it to another device. */
const KEY = 'piano-basics-delay'

export function getDelay(): number | null {
  const v = readEntry(KEY)
  return isDelay(v) ? v : null
}
export const saveDelay = (seconds: number) => writeEntry(KEY, seconds)
