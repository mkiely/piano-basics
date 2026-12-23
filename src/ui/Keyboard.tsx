const BLACK = new Set([1, 3, 6, 8, 10])
const isBlack = (m: number) => BLACK.has(m % 12)

interface Props { low: number; high: number; show?: number[]; heard?: number[]; onPlay?: (midi: number) => void }

export function Keyboard({ low, high, show = [], heard = [], onPlay }: Props) {
  let from = low
  let to = high
  while (from % 12 !== 0) from--
  while (to % 12 !== 11) to++
  const keys = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  const whites = keys.filter((m) => !isBlack(m))
  const state = (m: number) => (heard.includes(m) ? 'heard' : show.includes(m) ? 'show' : undefined)
  const props = (m: number) => ({ 'data-midi': m, 'data-state': state(m), onPointerDown: onPlay && (() => onPlay(m)) })
  return (
    <svg className="keyboard" viewBox={`0 0 ${whites.length * 20} 84`} role="img" aria-label="Piano keyboard">
      {whites.map((m, i) => (
        <g key={m}>
          <rect className="white" x={i * 20 + 0.5} y={0.5} width={19} height={83} rx={2} {...props(m)} />
          {m === 60 && <text x={i * 20 + 10} y={78} textAnchor="middle">C4</text>}
        </g>
      ))}
      {keys.filter(isBlack).map((m) => (
        <rect key={m} className="black" x={whites.indexOf(m - 1) * 20 + 14} y={0.5} width={12} height={52} rx={1.5} {...props(m)} />
      ))}
    </svg>
  )
}
