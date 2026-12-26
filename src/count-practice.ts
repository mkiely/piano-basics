import type { ActiveTime } from './practice-time.ts'
import { setLive } from './timer.ts'

interface Counting {
  /** Save what has been counted so far. */
  spend: () => void
  /** The page is hidden or the lesson is over: stop the time, and save it. */
  end: () => void
  /** A tap or a key on the screen. Left out where only playing counts. */
  active?: () => void
}
/** Counts practice while a lesson is on, and shows it in the timer. Returns a function that stops it. */
export function countPractice(practice: ActiveTime, { spend, end, active }: Counting): () => void {
  // Straight away, because a phone may stop the page before React gets to it.
  const hide = () => { if (document.hidden) end() }
  practice.run(performance.now())
  setLive({
    pending: () => practice.pending(performance.now()),
    running: () => practice.running,
    flush: () => {
      if (practice.running) practice.active(performance.now())
      spend()
    },
  })
  document.addEventListener('visibilitychange', hide)
  if (active) for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, active)
  return () => {
    document.removeEventListener('visibilitychange', hide)
    if (active) for (const type of ['pointerdown', 'keydown']) document.removeEventListener(type, active)
    end()
    setLive(null)
  }
}
