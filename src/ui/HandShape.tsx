import type { ReactNode } from 'react'
import type { Hand } from '../music/fingering.ts'
import { handOn, openHand, type HandPose, type Point } from '../music/hand.ts'

/** A smooth closed curve through some points. */
const smooth = (points: Point[]) => {
  const at = (i: number) => points[(i + points.length) % points.length]
  const text = (...ps: Point[]) => ps.map((p) => p.map((n) => n.toFixed(3)).join(' ')).join(' ')
  // Each curve leaves a point in the direction between that point's neighbours.
  const lean = (i: number, way: 1 | -1): Point => [0, 1].map((n) => at(i)[n] + (way * (at(i + 1)[n] - at(i - 1)[n])) / 6) as Point
  return `M${text(at(0))}${points.map((_, i) => `C${text(lean(i, 1), lean(i + 1, -1), at(i + 1))}`).join('')}Z`
}

/** Browsers space out letters smaller than a pixel, so they are written large and then shrunk. */
export const Words = ({ x, y, size, children }: { x: number; y: number; size: number; children: ReactNode }) =>
  <text transform={`translate(${x} ${y}) scale(${size / 20})`} fontSize="20">{children}</text>

/** A numbered hand, where one unit is a white key. Fingers that are playing are coloured. */
function Drawn({ pose: { tips, shapes }, playing = [] }: { pose: HandPose; playing?: number[] }) {
  const d = shapes.map(smooth)
  // The same shapes twice: with a wide line, then without one, which leaves a single line around the whole hand.
  return (
    <g className="hand">
      {['outline', 'skin'].map((layer) => <g key={layer} className={layer}>{d.map((path, i) => <path key={i} d={path} />)}</g>)}
      {tips.map(([x, y], f) => (
        <g key={f} className={playing.includes(f + 1) ? 'playing' : undefined}><circle cx={x} cy={y} r="0.24" /><Words x={x} y={y} size={0.38}>{f + 1}</Words></g>
      ))}
    </g>
  )
}

interface Props { side: Hand; fingers: number[]; keys: number[]; from: number }
/** A hand on some keys, for inside another drawing, where y = 0 is the front of the keys. */
export const HandShape = ({ side, fingers, keys, from }: Props) => <Drawn pose={handOn(side, fingers, keys, from)} playing={fingers} />
export const OpenHand = ({ side }: { side: Hand }) => <Drawn pose={openHand(side)} />
