import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { smooth, type Run } from '../progress.ts'

const HEIGHT = 170
const PAD = { top: 10, right: 14, bottom: 26, left: 44 }
/** With more runs than this the dots would hide the line, so they are small and faint behind it. */
const CROWDED = 40
/** How many runs the line is typical of. With only a few, it joins the dots instead. */
const smoothOver = (runs: number) => (runs < 6 ? 1 : runs <= CROWDED ? 5 : 15)

interface Props {
  title: string
  /** Which way is better. */
  note: string
  runs: Run[]
  /** One for each run. Null leaves a gap. */
  values: (number | null)[]
  /** From the bottom to the top of the chart. */
  ticks: number[]
  format: (value: number) => string
  /** For the axis, where the values are round. */
  short?: (value: number) => string
}

const day = (at: number) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** One measure over a lesson's runs, oldest first. */
export function Chart({ title, note, runs, values, ticks, format, short = format }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const top = ticks.at(-1)!
  const x = (i: number) => PAD.left + (i / Math.max(1, runs.length - 1)) * (width - PAD.left - PAD.right)
  const y = (v: number) => PAD.top + (1 - v / top) * (HEIGHT - PAD.top - PAD.bottom)
  const over = smoothOver(runs.length)
  const crowded = runs.length > CROWDED
  const line = smooth(values, over).flatMap((v, i) => (v === null ? [] : [`${x(i).toFixed(1)},${y(v).toFixed(1)}`]))
  const known = values.flatMap((v, i) => (v === null ? [] : [i]))
  const at = picked !== null && known.includes(picked) ? picked : known.at(-1)!

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const from = e.clientX - e.currentTarget.getBoundingClientRect().left
    setPicked(known.reduce((best, i) => (Math.abs(x(i) - from) < Math.abs(x(best) - from) ? i : best)))
  }
  const [first, last] = [known[0], known.at(-1)!]
  return (
    <figure className="chart">
      <figcaption>
        <strong>{title}</strong>
        <span className="value">{format(values[at]!)} <small>{picked === null ? 'latest' : `run ${at + 1}`}, {day(runs[at].at)}</small></span>
        <span className="note">{note} Each dot is a run.{over > 1 && ` The line is the typical value of the last ${over}.`}</span>
      </figcaption>
      <div ref={box} style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg width={width} height={HEIGHT} role="img"
            aria-label={`${title} over ${runs.length} runs, from ${format(values[first]!)} to ${format(values[last]!)}. The table below has every run.`}
            onPointerMove={pick} onPointerDown={pick} // A finger always leaves when it lifts, so after a tap the run stays picked.
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPicked(null) }}>
            {ticks.map((t) => (
              <g key={t}>
                <line className="grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
                <text x={PAD.left - 8} y={y(t)} textAnchor="end" dominantBaseline="central">{short(t)}</text>
              </g>
            ))}
            <text x={PAD.left} y={HEIGHT - 6}>Run 1, {day(runs[0].at)}</text>
            <text x={width - PAD.right} y={HEIGHT - 6} textAnchor="end">Run {runs.length}, {day(runs.at(-1)!.at)}</text>
            {picked !== null && <line className="cross" x1={x(at)} x2={x(at)} y1={PAD.top} y2={HEIGHT - PAD.bottom} />}
            {crowded && <g className="faint">{known.map((i) => <circle key={i} cx={x(i)} cy={y(values[i]!)} r={2} />)}</g>}
            <polyline points={line.join(' ')} />
            {known.filter((i) => !crowded || (picked !== null && i === at)).map((i) => <circle key={i} cx={x(i)} cy={y(values[i]!)} r={i === at && picked !== null ? 6 : 4} />)}
          </svg>
        )}
      </div>
    </figure>
  )
}
