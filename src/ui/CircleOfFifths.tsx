import { circleOfFifths, pitchName, type KeyPair } from '../music/theory.ts'
import { plural } from '../words.ts'

// Distances from the centre, in drawing units.
const RINGS = { edge: 196, major: 128, minor: 74 }

const at = (place: number, radius: number) => {
  const angle = (place * Math.PI) / 6
  return { x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius }
}
const count = ({ signature: n }: KeyPair) => (n === 0 ? '0' : `${Math.abs(n)}${n > 0 ? '♯' : '♭'}`)
const spoken = ({ signature: n }: KeyPair) => (n === 0 ? 'no sharps or flats' : plural(Math.abs(n), n > 0 ? 'sharp' : 'flat'))
const description = `Circle of fifths. Clockwise from the top: ${circleOfFifths
  .map((keys) => keys.map((k) => `${pitchName(k.major)} major and ${pitchName(k.minor)} minor, ${spoken(k)}`).join(', or '))
  .join('; ')}.`

export const CircleOfFifths = () => (
  <svg className="circle" viewBox="-200 -200 400 400" role="img" aria-label={description}>
    {Object.values(RINGS).map((r) => <circle key={r} r={r} />)}
    {circleOfFifths.map((keys, place) => {
      const [inner, outer] = [at(place + 0.5, RINGS.minor), at(place + 0.5, RINGS.edge)]
      const major = at(place, (RINGS.edge + RINGS.major) / 2)
      const minor = at(place, (RINGS.major + RINGS.minor) / 2)
      const two = keys.length > 1
      return (
        <g key={place}>
          <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} />
          <text x={major.x} y={major.y - 8} fontSize={two ? 19 : 26} fontWeight="700">{keys.map((k) => pitchName(k.major)).join(' / ')}</text>
          <text x={major.x} y={major.y + 14} fontSize="13">{keys.map(count).join(' / ')}</text>
          {keys.map((k, i) => (
            <text key={i} x={minor.x} y={minor.y + (two ? i * 17 - 8.5 : 0)} fontSize={two ? 14 : 17} fontWeight="600">{pitchName(k.minor)}m</text>
          ))}
        </g>
      )
    })}
    <text y="-20" fontSize="13">Outside: major</text>
    <text y="0" fontSize="13">Inside: minor</text>
    <text y="20" fontSize="13">♯ sharps  ♭ flats</text>
  </svg>
)
