/** How often to ask again while the screen may still go to sleep. */
const RETRY_MS = 10_000

/**
 * Keep the screen on until the returned function is called.
 *
 * Safari refuses unless the player has just touched the page, so asking once isn't enough: it is refused when the
 * microphone resumes by itself, and the lock is lost whenever the page is hidden. So ask now, then again on every touch
 * until it works. A player at the piano may not touch the screen for many minutes, and Safari remembers an earlier yes, so
 * also try now and then without one. `onNeedsTap` says when only a touch can help.
 */
export function keepAwake(onNeedsTap: (needed: boolean) => void): () => void {
  if (!('wakeLock' in navigator)) return () => {}
  let lock: WakeLockSentinel | null = null
  let asking = false
  let stopped = false

  const ask = async (why: 'start' | 'touch' | 'retry') => {
    if (lock || asking || stopped || document.hidden) return
    asking = true
    try {
      const got = await navigator.wakeLock.request('screen')
      if (stopped) return void got.release()
      lock = got
      got.addEventListener('release', () => {
        lock = null
        // Lost while in use, for example to a low battery. Asking again at once could go round for ever.
        if (!stopped && !document.hidden) onNeedsTap(true)
      })
      onNeedsTap(false)
    } catch {
      // Refused straight after a touch: the device won't allow it, so another tap is no use.
      if (!stopped && why !== 'retry') onNeedsTap(why === 'start')
    } finally {
      asking = false
    }
  }
  const touch = () => void ask('touch')
  const show = () => void ask('start')
  // Not `pointerup`, which can come before Safari counts the touch.
  const touches = ['touchend', 'click', 'keydown']
  touches.forEach((t) => document.addEventListener(t, touch))
  document.addEventListener('visibilitychange', show)
  const retry = setInterval(() => void ask('retry'), RETRY_MS)
  void ask('start')

  return () => {
    stopped = true
    clearInterval(retry)
    touches.forEach((t) => document.removeEventListener(t, touch))
    document.removeEventListener('visibilitychange', show)
    onNeedsTap(false)
    void lock?.release()
  }
}
