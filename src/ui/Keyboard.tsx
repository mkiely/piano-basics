import { isBlack } from '../music/theory.ts'
import type { Range } from '../piano.ts'

interface Props { piano: Range; low: number; high: number; minOctaves: number; show?: number[];
  /** The finger for each key in `show`. */
  fingers?: number[]
  /** Read out by screen readers after "Piano keyboard". */
  hint?: string
  onPlay?: (midi: number) => void }

export function Keyboard({ piano, low, high, minOctaves, show = [], fingers, hint, onPlay }: Props) {
  let from = low - (low % 12)
  let to = high + 11 - (high % 12)
  // Add octaves towards the middle of the piano so keys keep a natural shape on wide screens.
  while ((to - from + 1) / 12 < minOctaves) {
    if (from >= 60) from -= 12
    else to += 12
  }
  // A small keyboard fits whole, which shows the player exactly where to look. Never draw keys a larger one lacks.
  const whole = minOctaves > 1 && piano.high - piano.low < 37
  from = whole ? piano.low : Math.max(from, piano.low)
  to = whole ? piano.high : Math.min(to, piano.high)
  const keys = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  const whites = keys.filter((m) => !isBlack(m))
  const unit = 100 / whites.length
  const props = (m: number) => ({ 'data-midi': m, 'data-state': show.includes(m) ? 'show' : undefined, onPointerDown: onPlay && (() => onPlay(m)) })
  const finger = (m: number) => {
    const n = fingers?.[show.indexOf(m)]
    return n && <b>{n}</b>
  }
  return (
    <div className="keyboard" role="img" aria-label={hint ? `Piano keyboard. ${hint}` : 'Piano keyboard'}>
      {whites.map((m, i) => (
        <span key={m} className="white" style={{ left: `${i * unit}%`, width: `${unit}%` }} {...props(m)}>{finger(m)}{m === 60 && 'C4'}</span>
      ))}
      {keys.filter(isBlack).map((m) => (
        <span key={m} className="black" style={{ left: `${(whites.indexOf(m - 1) + 0.7) * unit}%`, width: `${0.6 * unit}%` }} {...props(m)}>{finger(m)}</span>
      ))}
    </div>
  )
}
