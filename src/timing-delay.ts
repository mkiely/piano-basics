import { isDelay } from './music/tapping.ts'

/** The delay learned for this device, in seconds. In an entry of its own, so that a backup never takes it to another device. */
const KEY = 'piano-basics-delay'

export function getDelay(): number | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return isDelay(v) ? v : null
  } catch {
    return null
  }
}
/** False when the browser won't save it. */
export function saveDelay(seconds: number): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(seconds))
    return true
  } catch {
    return false
  }
}
