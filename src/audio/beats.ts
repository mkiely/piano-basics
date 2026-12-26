import { startClock } from './clock.ts'
import { mic } from './mic.ts'

/**
 * Beats on the microphone's audio clock, so call it only while that is on. `onBeat` gets each one a little early, to sound its click
 * at exactly `time`, and returns what to do once the player hears it. Returns a function that stops it.
 */
export function startBeats(period: () => number, onBeat: (time: number, count: number) => (() => void) | undefined): () => void {
  const timers = new Set<ReturnType<typeof setTimeout>>()
  const stop = startClock(() => mic.time, period, (time, count) => {
    const heard = onBeat(time, count)
    if (!heard) return
    const timer = setTimeout(() => {
      timers.delete(timer)
      heard()
    }, Math.max(0, time + mic.delay - mic.time) * 1000)
    timers.add(timer)
  })
  return () => {
    stop()
    timers.forEach(clearTimeout)
  }
}
