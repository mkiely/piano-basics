import { isRecord } from './data.ts'
import { readEntry, writeEntry } from './entries.ts'
import { plural } from './words.ts'

/** Kept apart from the saved data: it describes this device, so it doesn't belong in a backup. */
const KEY = 'piano-basics-backup'
const FIRST_AFTER_RUNS = 5
const AGAIN_AFTER_MS = 14 * 24 * 60 * 60 * 1000

interface LastBackup { at: number; runs: number }

export function lastBackup(): LastBackup | null {
  const v = readEntry(KEY)
  return isRecord(v) && Number.isFinite(v.at) && Number.isFinite(v.runs) ? { at: v.at as number, runs: v.runs as number } : null
}

/** Record that a file now holds everything up to `runs` finished lessons, by everyone on this device. If it can't be saved, the reminder just shows again. */
export const noteBackup = (runs: number, at = Date.now()) => writeEntry(KEY, { at, runs })

/** Runs were removed, or came from a file, so they aren't new since the last backup. */
export function shiftBackup(change: number) {
  const last = lastBackup()
  if (last && change) noteBackup(Math.max(0, last.runs + change), last.at)
}

/** The reminder to show, or null when there is nothing new worth saving. */
export function reminder(last: LastBackup | null, runs: number, now: number): string | null {
  if (!last) return runs >= FIRST_AFTER_RUNS ? `You've finished ${runs} lessons and have no backup yet.` : null
  // Fewer lessons than last time means progress was cleared, so everything since is new.
  const fresh = runs >= last.runs ? runs - last.runs : runs
  if (!fresh || now - last.at < AGAIN_AFTER_MS) return null
  const date = new Date(last.at).toLocaleDateString(undefined, { dateStyle: 'medium' })
  return `${plural(fresh, 'lesson')} finished since your last backup on ${date}.`
}
