import type { Hand } from '../music/fingering.ts'
import { keyShapes, type Span } from '../music/keys.ts'
import { HandShape } from './HandShape.tsx'

/** A bracket over or under some keys, with a few words. */
interface Bracket extends Span { text: string }

/** An arrow over the keys from one to another, up or down, with a few words such as the size of the step. */
export interface Hop extends Span { text: string; wrong?: boolean }

interface Props {
  /** The first and last keys, as MIDI numbers. Both must be white. */
  from: number
  to: number
  /** What to write on a key, one string for each line. */
  label?: (midi: number) => string[]
  above?: Bracket[]
  below?: Bracket[]
  /** Use these or `above`, not both. */
  hops?: Hop[]
  /** Keys to colour in. */
  lit?: number[]
  /** A hand with these fingers on these keys. The keys are drawn longer, and labels stand above them, where the hand doesn't cover them. */
  hand?: { side: Hand; fingers: number[]; keys: number[] }
  /** Says in words what the drawing shows. */
  description: string
}

// Drawing units. A phone shows about one pixel for each.
const WIDTH = 360
const BRACKET = 28
const HOP = 38
const NAMES = 20
/** How much of the hand and wrist shows in front of the keys, in white keys. */
const IN_FRONT = 3.9

/** A keyboard for reading and printing, with a label on any key. `Keyboard.tsx` is the one used in lessons. */
export function KeyDiagram({ from, to, label = () => [], above = [], below = [], hops = [], lit = [], hand, description }: Props) {
  const shapes = keyShapes(from, to)
  const unit = WIDTH / shapes.at(-1)!.to
  const height = hand ? unit * 4.6 : 60 + unit * 1.8
  const [top, bottom] = [hops.length ? HOP : above.length ? BRACKET : hand ? NAMES : 1, hand ? unit * IN_FRONT : below.length ? BRACKET : 1]
  const edges = (span: Span) => ({
    left: shapes.find((k) => k.midi === span.from)!.from * unit,
    right: shapes.find((k) => k.midi === span.to)!.to * unit,
  })
  const keys = (black: boolean) => {
    const drawn = shapes.filter((k) => k.black === black).map((k) => ({ ...k, lines: label(k.midi) }))
    const width = unit * (black ? 0.62 : 1)
    const size = Math.min(black ? 14 : 18, (width * 0.85) / Math.max(1, ...drawn.flatMap((k) => k.lines.map((l) => l.length))))
    const tall = black ? height * (hand ? 0.55 : 0.6) : height
    return drawn.map(({ midi, from: left, lines }) => (
      <g key={midi} className={`${black ? 'black' : 'white'}${lit.includes(midi) ? ' lit' : ''}${hand ? ' named-above' : ''}`}>
        <rect x={left * unit} width={width} height={tall} rx={Math.min(4, unit / 8)} />
        {lines.map((line, i) => (
          <text key={i} x={left * unit + width / 2} y={(hand ? 2 : tall) - 8 - (lines.length - 1 - i) * size * 1.3} fontSize={size}>{line}</text>
        ))}
      </g>
    ))
  }
  /** The bracket's ends point at the keys. `y` is the keys' edge and `away` points from it. */
  const brackets = (list: Bracket[], y: number, away: 1 | -1) => list.map((b) => {
    const { left, right } = edges(b)
    return (
      <g key={b.from}>
        <path d={`M${left + 1} ${y + away * 3}v${away * 5}H${right - 1}v${away * -5}`} />
        <text x={(left + right) / 2} y={y + (away > 0 ? 23 : -13)} fontSize="13">{b.text}</text>
      </g>
    )
  })
  const middle = (midi: number) => {
    const { left, right } = edges({ from: midi, to: midi })
    return (left + right) / 2
  }
  return (
    <svg className="key-diagram" viewBox={`-1 ${-top} ${WIDTH + 2} ${top + height + bottom}`} role="img" aria-label={description}>
      {keys(false)}
      {keys(true)}
      {brackets(above, 0, -1)}
      {hops.map((h) => {
        // The gap leaves room for the next arrow to start from the same key.
        const gap = h.to > h.from ? 3 : -3
        const [start, end] = [middle(h.from) + gap, middle(h.to) - gap]
        return (
          <g key={h.from} className={h.wrong ? 'wrong' : undefined}>
            <path d={`M${start} -3C${start} -24 ${end} -24 ${end} -3m-3.5 -5l3.5 5l3.5 -5`} />
            <text x={(start + end) / 2} y={-24} fontSize="11">{h.text}</text>
          </g>
        )
      })}
      {brackets(below, height, 1)}
      {hand && <g transform={`translate(0 ${height}) scale(${unit})`}><HandShape {...hand} from={from} /></g>}
    </svg>
  )
}
