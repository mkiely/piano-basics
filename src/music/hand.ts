/**
 * Where a hand rests when its fingers are on some keys, seen from above. The drawing is worked out from the keys and the finger
 * numbers, never posed by hand. Lengths are in white keys, x from the left edge of the first key and y down from the front edge of the
 * keys, so places on the keys have a negative y. Proportions are estimates of an adult hand.
 */
import type { Hand } from './fingering.ts'
import { keyShapes } from './keys.ts'

export type Point = [x: number, y: number]
/** `tips` and `roots` go from the thumb to the little finger. `shapes` are smooth closed outlines that overlap and together make the hand. */
export interface HandPose { tips: Point[]; roots: Point[]; shapes: Point[][] }

interface Place { x: number; y: number; turn: number }

// A right hand, around the root of its middle finger. The thumb's root is near the wrist.
const ROOTS: Point[] = [[-0.5, 2.9], [-0.84, 0.12], [0, 0], [0.8, 0.12], [1.5, 0.5]]
const RESTING: Point[] = [[-2, -0.95], [-1, -2.05], [0, -2.3], [1, -2.1], [2, -1.6]]
/** From beside the index finger, along the gaps between the fingers, and down past the wrist. The thumb covers the side it is on. */
const PALM: Point[] = [[-1.08, 0.7], [-0.42, 0.05], [0.4, 0.05], [1.15, 0.35], [1.58, 0.65], [1.68, 1.15], [1.6, 1.9], [1.4, 2.8], [1.2, 3.6], [1.2, 4.4], [1.3, 6], [-0.95, 6], [-0.86, 4.6], [-0.74, 3.8], [-0.8, 2.6], [-1.05, 1.4]]
/** Half the width of a finger from its root to its tip, slightly wider at the joints. */
const WIDTHS: [share: number, half: number][] = [[-0.35, 0.34], [0, 0.36], [0.2, 0.35], [0.42, 0.355], [0.62, 0.33], [0.8, 0.33], [1, 0.3]]
/** The thumb up to its joint, and from there to its tip. */
const THUMB = [1.9, 2.5]
/** How long each finger can look from above: well curved, and nearly straight. */
export const REACH = [[1.8, 4.5], [1.4, 3.1], [1.5, 3.4], [1.4, 3.2], [1.1, 2.7]]
/** How far in from the front edge each finger plays. */
const DEPTH = { white: [0.45, 1.55, 1.8, 1.6, 1.1], black: [2.4, 2.6, 2.7, 2.6, 2.5] }
/** The thumb and little finger reach sideways more easily than the others. */
const STIFFNESS = [0.35, 1, 1, 1, 0.8]
/** How far the middle finger's root is in front of the keys, if nothing pulls it elsewhere. */
const IN_FRONT = 0.5

export const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
const placed = ([x, y]: Point, { x: dx, y: dy, turn }: Place): Point =>
  [x * Math.cos(turn) - y * Math.sin(turn) + dx, x * Math.sin(turn) + y * Math.cos(turn) + dy]

/** The place that keeps the playing fingers in reach and nearest to how they rest, found in ever smaller steps. */
function settle(playing: [finger: number, tip: Point][]): Place {
  const strain = (place: Place) => playing.reduce((sum, [f, tip]) => {
    const [rest, length] = [placed(RESTING[f], place), distance(placed(ROOTS[f], place), tip)]
    const beyond = Math.max(0, length - REACH[f][1], REACH[f][0] - length)
    return sum + STIFFNESS[f] * ((rest[0] - tip[0]) ** 2 + 0.6 * (rest[1] - tip[1]) ** 2) + 300 * beyond ** 2
  }, 6 * place.turn ** 2 + 0.15 * (place.y - IN_FRONT) ** 2)
  let best: Place = { x: playing.reduce((sum, [f, tip]) => sum + tip[0] - RESTING[f][0], 0) / playing.length, y: IN_FRONT, turn: 0 }
  for (let step = 0.5; step > 0.002; ) {
    const { x, y, turn } = best
    const better = [step, -step].flatMap((s) => [{ x: x + s, y, turn }, { x, y: y + s, turn }, { x, y, turn: turn + s / 3 }])
      .find((place) => strain(place) < strain(best) - 1e-9)
    if (better) best = better
    else step /= 2
  }
  return best
}

/** Where the thumb bends. From above, a thumb that bends a lot looks shorter instead of sticking out. */
function bend(root: Point, tip: Point): Point {
  const reach = Math.min(distance(root, tip), THUMB[0] + THUMB[1] - 0.01)
  const [a, b] = THUMB.map((length) => length * Math.min(1, reach / (0.95 * (THUMB[0] + THUMB[1]))))
  const angle = Math.atan2(tip[1] - root[1], tip[0] - root[0]) - Math.acos((a ** 2 + reach ** 2 - b ** 2) / (2 * a * reach))
  return [root[0] + a * Math.cos(angle), root[1] + a * Math.sin(angle)]
}

const toward = (a: Point, b: Point, share: number): Point => [a[0] + share * (b[0] - a[0]), a[1] + share * (b[1] - a[1])]

/** An outline around a line of points, each with half the width there, and a round end. */
function limb(line: [at: Point, half: number][]): Point[] {
  const angles = line.map((_, i) => {
    const [before, after] = [line[Math.max(0, i - 1)][0], line[Math.min(line.length - 1, i + 1)][0]]
    return Math.atan2(after[1] - before[1], after[0] - before[0])
  })
  const around = (i: number, turn: number): Point => {
    const [[x, y], half] = line[i]
    return [x + half * Math.cos(angles[i] + turn), y + half * Math.sin(angles[i] + turn)]
  }
  const [last, side] = [line.length - 1, Math.PI / 2]
  return [...line.map((_, i) => around(i, -side)), around(last, -side / 2), around(last, 0), around(last, side / 2), ...line.map((_, i) => around(last - i, side))]
}

/** The thumb, and the skin between it and the index finger, which keeps the thumb from looking long. */
function thumb(heel: Point, root: Point, tip: Point, index: Point, wrist: Point): Point[][] {
  const joint = bend(root, tip)
  const fold = toward(joint, tip, 0.42)
  return [
    limb([[heel, 0.36], [root, 0.44], [toward(root, joint, 0.5), 0.48], [joint, 0.44], [toward(joint, tip, 0.4), 0.38], [toward(joint, tip, 0.7), 0.38], [tip, 0.3]]),
    [fold, toward(toward(fold, index, 0.5), wrist, 0.17), index, wrist, joint],
  ]
}

/** The whole hand, once its place and fingertips are known. */
function pose(place: Place, tips: Point[]): HandPose {
  const at = (p: Point) => placed(p, place)
  const roots = ROOTS.map(at)
  const fingers = [1, 2, 3, 4].map((f) => limb(WIDTHS.map(([share, half]) => [toward(roots[f], tips[f], share), f === 4 ? half * 0.9 : half])))
  return { tips, roots, shapes: [...thumb(at([-0.36, 4]), roots[0], tips[0], at([-0.75, 0.85]), at([0, 2.6])), PALM.map(at), ...fingers] }
}

const mirrored = ({ tips, roots, shapes }: HandPose): HandPose => {
  const flip = (points: Point[]) => points.map(([x, y]): Point => [-x, y])
  return { tips: flip(tips), roots: flip(roots), shapes: shapes.map(flip) }
}

/** A flat, open hand that isn't playing, around the root of its middle finger. */
export function openHand(hand: Hand): HandPose {
  const open = pose({ x: 0, y: 0, turn: 0 }, [[-2.25, 0.2], [-1.2, -2.35], [0, -2.75], [1.08, -2.35], [2.1, -1.4]])
  return hand === 'left' ? mirrored(open) : open
}

/** A hand with each of `fingers`, 1 to 5, on the key at the same place in `keys`. `from` is the first key drawn, and must be white. */
export function handOn(hand: Hand, fingers: number[], keys: number[], from: number): HandPose {
  // A left hand is worked out as a right hand in a mirror.
  const mirror = ([x, y]: Point): Point => [hand === 'left' ? -x : x, y]
  const shapes = keyShapes(from, Math.max(...keys))
  const playing = fingers.map((finger, i): [number, Point] => {
    const key = shapes.find((k) => k.midi === keys[i])!
    return [finger - 1, mirror([(key.from + key.to) / 2, -DEPTH[key.black ? 'black' : 'white'][finger - 1]])]
  }).sort((a, b) => a[0] - b[0])
  const place = settle(playing)
  const tips = RESTING.map((resting, f): Point => {
    const rest = placed(resting, place)
    const [before, after] = [playing.findLast(([p]) => p <= f), playing.find(([p]) => p >= f)]
    if (!before || !after) return rest
    if (before === after) return before[1]
    // A finger that isn't playing stays evenly between those that are, so that it never lies over one.
    const share = (f - before[0]) / (after[0] - before[0])
    return [before[1][0] + share * (after[1][0] - before[1][0]), rest[1]]
  })
  const drawn = pose(place, tips)
  return hand === 'left' ? mirrored(drawn) : drawn
}
