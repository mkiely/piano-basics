/** Saving on this device. The browser may refuse, as in a private window or when it is out of space, and just naming the storage can throw. */

/** Null when there is no such entry, and undefined when it can't be read. */
export function readEntry(key: string, storage = () => localStorage): unknown {
  try {
    return JSON.parse(storage().getItem(key) ?? 'null')
  } catch {
    return undefined
  }
}
/** False when it couldn't be saved. */
export function writeEntry(key: string, value: unknown, storage = () => localStorage): boolean {
  try {
    storage().setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
