import { useCallback, useRef, type RefObject } from 'react'

const share = (loudness: number) => Math.max(0, Math.min(1, 1 + Math.log10(loudness + 1e-6) / 3.2))

/** For a `Meter`: its ref, and a function that shows how loud the sound is. It is called many times a second, so nothing is rendered again. */
export function useMeter(): [RefObject<HTMLSpanElement | null>, (loudness: number) => void] {
  const bar = useRef<HTMLSpanElement>(null)
  return [bar, useCallback((loudness) => { if (bar.current) bar.current.style.transform = `scaleX(${share(loudness)})` }, [])]
}
export const Meter = ({ bar }: { bar: RefObject<HTMLSpanElement | null> }) => <div className="meter" title="Microphone level"><span ref={bar} /></div>
