import { keyShapes, type Span } from '../music/keys.ts'

/** A bracket over or under some keys, with a few words. */
export interface Bracket extends Span { text: string }

interface Props {
  /** The first and last keys, as MIDI numbers. Both must be white. */
  from: number
  to: number
  /** What to write on a key, one string for each line. */
  label?: (midi: number) => string[]
  above?: Bracket[]
  below?: Bracket[]
  /** Says in words what the drawing shows. */
  description: string
}

// Drawing units. A phone shows about one pixel for each.
const WIDTH = 360
const BRACKET = 28

/** A keyboard for reading and printing, with a label on any key. `Keyboard.tsx` is the one used in lessons. */
export function KeyDiagram({ from, to, label = () => [], above = [], below = [], description }: Props) {
  const shapes = keyShapes(from, to)
  const unit = WIDTH / shapes.at(-1)!.to
  const height = 60 + unit * 1.8
  const [top, bottom] = [above.length ? BRACKET : 1, below.length ? BRACKET : 1]
  const edges = (span: Span) => ({
    left: shapes.find((k) => k.midi === span.from)!.from * unit,
    right: shapes.find((k) => k.midi === span.to)!.to * unit,
  })
  const keys = (black: boolean) => {
    const drawn = shapes.filter((k) => k.black === black).map((k) => ({ ...k, lines: label(k.midi) }))
    const width = unit * (black ? 0.62 : 1)
    const size = Math.min(black ? 14 : 18, (width * 0.85) / Math.max(1, ...drawn.flatMap((k) => k.lines.map((l) => l.length))))
    const tall = black ? height * 0.6 : height
    return drawn.map(({ midi, from: left, lines }) => (
      <g key={midi} className={black ? 'black' : 'white'}>
        <rect x={left * unit} width={width} height={tall} rx={Math.min(4, unit / 8)} />
        {lines.map((line, i) => (
          <text key={i} x={left * unit + width / 2} y={tall - 8 - (lines.length - 1 - i) * size * 1.3} fontSize={size}>{line}</text>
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
  return (
    <svg className="key-diagram" viewBox={`-1 ${-top} ${WIDTH + 2} ${top + height + bottom}`} role="img" aria-label={description}>
      {keys(false)}
      {keys(true)}
      {brackets(above, 0, -1)}
      {brackets(below, height, 1)}
    </svg>
  )
}
