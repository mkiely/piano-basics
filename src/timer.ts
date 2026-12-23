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
}
const KEY = 'piano-basics-timer'
export const TIMER_CHOICES = [10, 15, 20, 30, 45, 60]

function load(): Timer | null {
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    return isRecord(v) && typeof v.player === 'string' && Number.isFinite(v.minutes) && Number.isFinite(v.used) ? (v as unknown as Timer) : null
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

export const startTimer = (player: string, minutes: number) => set({ player, minutes, used: 0 })
export const stopTimer = () => set(null)
export function runTimer(player: string, ms: number) {
  if (timer?.player === player) set({ ...timer, used: timer.used + ms })
}
export const getTimer = (player: string) => (timer?.player === player ? timer : null)
export const useTimer = (player: string) => useSyncExternalStore(subscribe, () => getTimer(player))
/** Whole minutes still to go, or 0 when the time is up. */
export const minutesLeft = ({ minutes, used }: Timer) => Math.max(0, Math.ceil(minutes - used / 60_000))
