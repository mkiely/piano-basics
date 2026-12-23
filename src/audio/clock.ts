/** Beats are handed over this many seconds early, so a late timer never makes one late. */
const AHEAD = 0.15

/**
 * Calls `onBeat` shortly before each beat with its exact time on the audio clock. Timers alone drift audibly.
 * `now` is that clock in seconds, and `period` the seconds between beats, which may change while running.
 * Returns a function that stops it.
 */
export function startClock(now: () => number, period: () => number, onBeat: (time: number, count: number) => void): () => void {
  let last = now() + 0.1 - period()
  let count = 0
  const tick = () => {
    // After a stall, drop the beats that were missed but keep the pulse where it would have been.
    const missed = Math.ceil((now() - last) / period()) - 1
    if (missed > 0) {
      last += missed * period()
      count += missed
    }
    while (last + period() < now() + AHEAD) {
      last += period()
      onBeat(last, count++)
    }
  }
  tick()
  const timer = setInterval(tick, 25)
  return () => clearInterval(timer)
}
