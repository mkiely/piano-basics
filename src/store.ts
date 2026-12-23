import { useSyncExternalStore } from 'react'
import type { Lesson } from './music/lessons.ts'
import type { KeyName } from './music/signatures.ts'
import { MOST_RUNS, percent, recordMistakes, summarize, type Outcome } from './progress.ts'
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

/** Save a finished run. `counts` is false for runs that shouldn't set a best score or join the progress charts. */
export function recordRun(lesson: Pick<Lesson, 'id' | 'clef'>, outcomes: Outcome[], counts: boolean, now = Date.now(), key?: KeyName) {
  const misses = { ...data.misses }
  // With help, a right answer doesn't prove the note was read, so only keep the misses.
  for (const { step, clean } of outcomes.filter((o) => !o.helped || !o.clean))
    for (const { midi: m } of step.notes) misses[m] = clean ? (misses[m] ?? 0) * 0.6 : Math.min(4, (misses[m] ?? 0) + 1.5)
  const next: Partial<Data> = { misses, mistakes: recordMistakes(data.mistakes, lesson, outcomes) }
  if (counts) {
    const { id } = lesson
    const run = summarize(outcomes, now, key)
    const old = data.lessons[id]
    next.lessons = { ...data.lessons, [id]: { best: Math.max(percent(run), old?.best ?? 0), runs: (old?.runs ?? 0) + 1 } }
    next.history = { ...data.history, [id]: [...(data.history[id] ?? []), run].slice(-MOST_RUNS) }
  }
  update(next)
}
