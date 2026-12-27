import { useEffect, useState } from 'react'
import { keepAwake } from '../wake.ts'

/** How long the screen stays on after a lesson pauses. The player may be working out a chord, or playing one that isn't heard. */
const LINGER_MS = 10 * 60_000

/** Keeps the screen on while `on`, and for a while afterwards until the lesson closes. Returns whether only a tap can help. */
export function useAwake(on: boolean): boolean {
  const [needsTap, setNeedsTap] = useState(false)
  const [lingering, setLingering] = useState(false)
  useEffect(() => {
    if (on) return setLingering(true)
    const t = setTimeout(() => setLingering(false), LINGER_MS)
    return () => clearTimeout(t)
  }, [on])
  const awake = on || lingering
  useEffect(() => (awake ? keepAwake(setNeedsTap) : undefined), [awake])
  return needsTap
}
