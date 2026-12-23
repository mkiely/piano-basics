import { useSyncExternalStore } from 'react'
import { defaults, readData, VERSION, type Data } from './data.ts'

const KEY = 'piano-basics'

function load() {
  try {
    return readData(JSON.parse(localStorage.getItem(KEY) ?? '{}'))
  } catch {
    return { data: defaults, newer: false }
  }
}
const loaded = load()
let data = loaded.data
/** True when a later version of the app saved the data. Saving over it could lose what this version can't read. */
let locked = loaded.newer
export const savingPaused = () => locked
const listeners = new Set<() => void>()

function save(next: Data) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, ...next }))
    return true
  } catch {
    return false
  }
}
function set(next: Data) {
  data = next
  listeners.forEach((f) => f())
}

export function update(change: Partial<Data>) {
  const next = { ...data, ...change }
  // Private browsing can refuse to save. Keep going without it.
  if (!locked) save(next)
  set(next)
}

/** Swap everything for imported data. If it can't be saved, nothing changes and this returns false. */
export function replaceData(next: Data): boolean {
  if (!save(next)) return false
  locked = false
  set(next)
  return true
}

let asked = false
/**
 * Ask the browser not to clear the data. Some browsers show a question, so call this only
 * once there is something worth keeping.
 */
export function keepStorage() {
  if (asked) return
  asked = true
  void navigator.storage?.persist?.().catch(() => {})
}

export function subscribe(f: () => void) {
  listeners.add(f)
  return () => void listeners.delete(f)
}
export const getData = () => data
export const useData = () =>
  useSyncExternalStore(subscribe, getData)

export const FLOORS = { low: 0.003, normal: 0.0008, high: 0.0003 }

/** `lessonId` is null for runs that shouldn't set a best score. */
export function recordRun(lessonId: string | null, results: { midis: number[]; clean: boolean }[]) {
  const misses = { ...data.misses }
  for (const { midis, clean } of results)
    for (const m of midis) misses[m] = clean ? (misses[m] ?? 0) * 0.6 : Math.min(4, (misses[m] ?? 0) + 1.5)
  const next: Partial<Data> = { misses }
  if (lessonId) {
    const score = Math.round((100 * results.filter((r) => r.clean).length) / results.length)
    const old = data.lessons[lessonId]
    next.lessons = { ...data.lessons, [lessonId]: { best: Math.max(score, old?.best ?? 0), runs: (old?.runs ?? 0) + 1 } }
  }
  update(next)
}
