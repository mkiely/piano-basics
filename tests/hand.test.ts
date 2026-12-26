import { expect, test } from 'vitest'
import { chordFingers, fiveFinger, type Hand } from '../src/music/fingering.ts'
import { distance, handOn, REACH } from '../src/music/hand.ts'
import { keyShapes } from '../src/music/keys.ts'
import { chord, isBlack, note } from '../src/music/theory.ts'

const HANDS: Hand[] = ['left', 'right']
/** Every shape the app gives fingers for, from every root, and five neighbouring white keys. */
const shapes = HANDS.flatMap((hand) => [
  ...['C4', 'F4', 'G4'].map((from) => {
    const start = note(from).midi
    const keys = Array.from({ length: 12 }, (_, i) => start + i).filter((m) => !isBlack(m)).slice(0, 5)
    return { name: `five from ${from}`, hand, keys, fingers: keys.map((_, i) => fiveFinger(i, hand)) }
  }),
  ...['C4', 'Db4', 'D4', 'Eb4', 'E4', 'F4', 'F#4', 'G4', 'Ab4', 'A4', 'Bb4', 'B4'].flatMap((root) => [
    ...(['major', 'minor'] as const).flatMap((quality) => [0, 1, 2].map((inversion) => ({ name: `${root} ${quality} ${inversion}`, notes: chord(note(root), quality, inversion).notes }))),
    { name: `${root} dom7`, notes: chord(note(root), 'dom7').notes },
  ].map(({ name, notes }) => ({ name, hand, keys: notes.map((n) => n.midi), fingers: chordFingers(notes, hand)! }))),
])
const FROM = note('C4').midi

test('each finger lands on its key', () => {
  for (const { name, hand, keys, fingers } of shapes) {
    const { tips } = handOn(hand, fingers, keys, FROM)
    const drawn = keyShapes(FROM, Math.max(...keys))
    keys.forEach((midi, i) => {
      const [key, [x, y]] = [drawn.find((k) => k.midi === midi)!, tips[fingers[i] - 1]]
      expect(x, `${name} ${hand}`).toBeGreaterThan(key.from)
      expect(x, `${name} ${hand}`).toBeLessThan(key.to)
      expect(y, `${name} ${hand}`).toBeLessThan(0)
    })
  }
})
test('no finger is stretched too far, and none cross', () => {
  for (const { name, hand, keys, fingers } of shapes) {
    const { tips, roots } = handOn(hand, fingers, keys, FROM)
    tips.forEach((tip, f) => {
      expect(distance(roots[f], tip), `${name} ${hand} ${f + 1}`).toBeGreaterThan(REACH[f][0] - 0.1)
      expect(distance(roots[f], tip), `${name} ${hand} ${f + 1}`).toBeLessThan(REACH[f][1] + 0.1)
      if (f > 0) expect((tip[0] - tips[f - 1][0]) * (hand === 'left' ? -1 : 1), `${name} ${hand} ${f + 1}`).toBeGreaterThan(0.4)
    })
  }
})
test('the left hand mirrors the right', () => {
  // Five white keys look the same from either end.
  const right = handOn('right', [1, 2, 3, 4, 5], [60, 62, 64, 65, 67], 60)
  const left = handOn('left', [5, 4, 3, 2, 1], [60, 62, 64, 65, 67], 60)
  right.tips.forEach(([x, y], i) => {
    expect(left.tips[i][0]).toBeCloseTo(5 - x)
    expect(left.tips[i][1]).toBeCloseTo(y)
  })
})
