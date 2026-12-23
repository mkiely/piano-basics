const BLACK = new Set([1, 3, 6, 8, 10])
const isBlack = (m: number) => BLACK.has(m % 12)

interface Props { low: number; high: number; minOctaves: number; show?: number[]; onPlay?: (midi: number) => void }

export function Keyboard({ low, high, minOctaves, show = [], onPlay }: Props) {
  let from = low - (low % 12)
  let to = high + 11 - (high % 12)
  // Add octaves towards the middle of the piano so keys keep a natural shape on wide screens.
  while ((to - from + 1) / 12 < minOctaves) {
    if (from >= 60) from -= 12
    else to += 12
  }
  const keys = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  const whites = keys.filter((m) => !isBlack(m))
  const unit = 100 / whites.length
  const props = (m: number) => ({ 'data-midi': m, 'data-state': show.includes(m) ? 'show' : undefined, onPointerDown: onPlay && (() => onPlay(m)) })
  return (
    <div className="keyboard" role="img" aria-label="Piano keyboard">
      {whites.map((m, i) => (
        <span key={m} className="white" style={{ left: `${i * unit}%`, width: `${unit}%` }} {...props(m)}>{m === 60 && 'C4'}</span>
      ))}
      {keys.filter(isBlack).map((m) => (
        <span key={m} className="black" style={{ left: `${(whites.indexOf(m - 1) + 0.7) * unit}%`, width: `${0.6 * unit}%` }} {...props(m)} />
      ))}
    </div>
  )
}
