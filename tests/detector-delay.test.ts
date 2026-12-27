import { expect, test } from 'vitest'
import { chords, strike } from './chord-cases.ts'
import { play, render } from './piano.ts'

const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1]
/** Milliseconds from a strike to the note being accepted. */
const delay = (notes: number[], audio: Float32Array, struck: number) => {
  const { acceptedAt: [at] } = play([notes], audio)
  return at === undefined ? Infinity : (at - struck) * 1000
}

// Strikes fall at different moments between two looks.
test.each([['low', 36, 47, 170], ['middle', 48, 66, 95], ['high', 67, 84, 85]])('%s notes are accepted quickly', (_, from, to, most) => {
  const delays: number[] = []
  for (let midi = from; midi <= to; midi++) {
    const at = 0.5 + (midi % 5) * 0.003
    delays.push(delay([midi], render([{ at, midi }], 1.2, { seed: midi, lowCut: 200 }), at))
  }
  expect(median(delays)).toBeLessThan(most)
})
test('chords are accepted quickly', () => {
  // The notes of these chords are struck 15 ms apart.
  const delays = chords.map((c, i) => delay(c, strike(c, i + 1), 0.3 + (c.length - 1) * 0.015))
  expect(median(delays)).toBeLessThan(140)
})
