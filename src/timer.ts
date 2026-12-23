import { useSyncExternalStore } from 'react'
import { isRecord } from './data.ts'

/**
 * The time a player set out to practise. It counts practice, not the clock on the wall, and carries on from one lesson to the
 * next. Kept for this window only, so that an update reloading the app doesn't lose it.
 */
export interface Timer {
  /** The profile it was set in. It never runs for anyone else. */
  player: string
  minutes: number
  /** Milliseconds practised since it was set. */
  used: number
  /** Paused by the player. Practice time still counts, but not towards the timer. */
  paused: boolean
}
const KEY = 'piano-basics-timer'
export const TIMER_CHOICES = [10, 15, 20, 30, 45, 60]

function load(): Timer | null {
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    return isRecord(v) && typeof v.player === 'string' && Number.isFinite(v.minutes) && Number.isFinite(v.used) ? { player: v.player, minutes: v.minutes as number, used: v.used as number, paused: v.paused === true } : null
  } catch {
    return null
  }
}
let timer = load()
const listeners = new Set<() => void>()
function set(next: Timer | null) {
  timer = next
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next))
  } catch { /* it still runs until the page is reloaded */ }
  listeners.forEach((f) => f())
}
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}

/** The lesson being played, whose latest seconds aren't saved yet. */
interface Live {
  /** Milliseconds practised since the last save. */
  pending: () => number
  /** False while the lesson waits for someone who has walked away. */
  running: () => boolean
  /** Save them now, so that they count as before a change to the timer. */
  flush: () => void
}
let live: Live | null = null
export function setLive(next: Live | null) {
  live = next
  listeners.forEach((f) => f())
}
export const useLive = () => useSyncExternalStore(subscribe, () => live)

function change(next: (timer: Timer) => Timer) {
  live?.flush()
  if (timer) set(next(timer))
}
export function startTimer(player: string, minutes: number) {
  live?.flush()
  set({ player, minutes, used: 0, paused: false })
}
export const pauseTimer = (paused: boolean) => change((t) => ({ ...t, paused }))
export const restartTimer = () => change((t) => ({ ...t, used: 0, paused: false }))
/** Once the time is up, the new minutes all count. */
export const addMinutes = (more: number) => change((t) => ({ ...t, minutes: t.minutes + more, used: Math.min(t.used, t.minutes * 60_000) }))
export const stopTimer = () => set(null)
export function runTimer(player: string, ms: number) {
  if (timer?.player === player && !timer.paused) set({ ...timer, used: timer.used + ms })
}
export const getTimer = (player: string) => (timer?.player === player ? timer : null)
export const useTimer = (player: string) => useSyncExternalStore(subscribe, () => getTimer(player))
/** What is left, also counting practice that isn't saved yet. */
export const millisecondsLeft = ({ minutes, used, paused }: Timer, pending = 0) => Math.max(0, minutes * 60_000 - used - (paused ? 0 : pending))
