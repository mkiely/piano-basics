import { useSyncExternalStore } from 'react'

export interface Data {
  length: number
  showNames: boolean
  /** Keep the keyboard strip open, showing the key for every note. */
  keysOpen: boolean
  tuningCents: number
  sensitivity: 'low' | 'normal' | 'high'
  lessons: Record<string, { best: number; runs: number }>
  misses: Record<number, number>
}
const KEY = 'piano-basics'
const defaults: Data = { length: 20, showNames: false, keysOpen: false, tuningCents: 0, sensitivity: 'normal', lessons: {}, misses: {} }

function load(): Data {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return defaults
  }
}
let data = load()
const listeners = new Set<() => void>()

export function update(change: Partial<Data>) {
  data = { ...data, ...change }
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch { /* private browsing: keep going without saving */ }
  listeners.forEach((f) => f())
}
export const getData = () => data
export const useData = () =>
  useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), getData)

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
