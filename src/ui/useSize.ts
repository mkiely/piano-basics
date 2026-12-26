import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** The size of an element in whole pixels, kept up to date. Zero until it is known. Set `off` when nothing needs it. */
export function useSize<E extends HTMLElement = HTMLDivElement>(off = false): [RefObject<E | null>, { width: number; height: number }] {
  const box = useRef<E>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    if (off) return
    const observer = new ResizeObserver(([e]) => setSize({ width: Math.floor(e.contentRect.width), height: Math.floor(e.contentRect.height) }))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [off])
  return [box, size]
}
