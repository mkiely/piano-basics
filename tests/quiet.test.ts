import { expect, test } from 'vitest'
import { FLOORS } from '../src/audio/detector.ts'
import { starts } from './onset-cases.ts'
import { play, RATE, render, rng } from './piano.ts'

/** A room with nobody playing: low rumble, some hiss and a mains hum, at this root mean square. */
function room(seconds: number, level: number, seed: number): Float32Array {
  const random = rng(seed)
  const out = new Float32Array(seconds * RATE)
  let [low, middle, sum] = [0, 0, 0]
  for (let i = 0; i < out.length; i++) {
    const w = random() * 2 - 1
    low = low * 0.995 + w * 0.05
    middle = middle * 0.9 + w * 0.1
    const hum = [0.1, 0.06, 0.03].reduce((s, amp, h) => s + amp * Math.sin((2 * Math.PI * 60 * (h + 1) * i) / RATE), 0)
    out[i] = low + middle * 0.8 + w * 0.05 + hum
    sum += out[i] ** 2
  }
  const scale = level / Math.sqrt(sum / out.length)
  return out.map((v) => v * scale)
}
/** Far quieter than the other tests, as a tablet's microphone hears soft playing without auto gain. */
const QUIET = 0.01

test('hears quiet playing in an ordinary room', () => {
  const bad: string[] = []
  for (const notes of [[36], [43], [48], [55], [60], [67], [72], [79], [84], [48, 52, 55], [60, 64, 67]])
    for (const seed of [1, 2]) {
      const audio = render(notes.map((midi) => ({ at: 0.6, midi, gain: QUIET })), 2, { noise: 0, seed })
      const around = room(2, 0.0006, seed)
      const r = play([notes], audio.map((v, i) => v + around[i]))
      if (r.step !== 1 || r.wrong.length) bad.push(`${notes}: ${JSON.stringify(r)}`)
    }
  expect(bad).toEqual([])
})
test('still names a quiet wrong note', () => {
  for (const [target, midi] of [[60, 62], [60, 72], [48, 55], [72, 71]]) {
    const r = play([[target]], render([{ at: 0.6, midi, gain: QUIET }], 2, { noise: 0.0001 }))
    expect(r.step, `want ${target} played ${midi}`).toBe(0)
    expect(r.wrong[0]?.midi).toBe(midi)
  }
})
test('an empty room is never taken for notes, at any sensitivity', () => {
  for (const floor of Object.values(FLOORS))
    for (const level of [0.0002, 0.002, 0.01])
      for (const target of [[36], [60], [84], [48, 52, 55]])
        expect(play([target], room(4, level, 5), { floor }), `${target} at ${level}, floor ${floor}`).toMatchObject({ step: 0, wrong: [] })
})
test('finds the starts of quiet taps', () => {
  const times = [0.5, 1.25, 1.625, 2, 2.75]
  const found = starts(render(times.map((at, i) => ({ at, midi: 60, gain: QUIET, release: (times[i + 1] ?? at + 1) - 0.04 })), 4, { noise: 0.0001 }))
  expect(found.length, String(found)).toBe(times.length)
  found.forEach((t, i) => expect(Math.abs(t - times[i])).toBeLessThan(0.015))
})
