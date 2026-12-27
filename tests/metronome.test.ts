import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { clickSamples } from '../src/audio/click.ts'
import { startClock } from '../src/audio/clock.ts'
import { FLOORS } from '../src/audio/detector.ts'
import { play, RATE, render } from './piano.ts'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())
const now = () => performance.now() / 1000

test('beats are evenly spaced and always handed over early', () => {
  const beats: number[] = []
  const stop = startClock(now, () => 0.5, (time, count) => {
    expect(time).toBeGreaterThan(now())
    expect(count).toBe(beats.length)
    beats.push(time)
  })
  vi.advanceTimersByTime(60_000)
  stop()
  expect(beats.length).toBeGreaterThanOrEqual(120)
  beats.forEach((t, i) => expect(t).toBeCloseTo(beats[0] + i * 0.5, 6))
  const { length } = beats
  vi.advanceTimersByTime(5000)
  expect(beats.length).toBe(length)
})
test('a new tempo applies from the next beat', () => {
  const beats: number[] = []
  let period = 1
  const stop = startClock(now, () => period, (time) => beats.push(time))
  vi.advanceTimersByTime(2000)
  const before = beats.length
  period = 0.4
  vi.advanceTimersByTime(2000)
  stop()
  const gaps = beats.slice(before + 1).map((t, i) => t - beats[before + i])
  expect(gaps.length).toBeGreaterThan(2)
  for (const g of gaps) expect(g).toBeCloseTo(0.4, 6)
})
test('after a stall it keeps the pulse without a burst of late beats', () => {
  const beats: [number, number][] = []
  let clock = 0
  const stop = startClock(() => clock, () => 0.5, (time, count) => beats.push([time, count]))
  clock = 10.02
  vi.advanceTimersByTime(25)
  clock = 10.5
  vi.advanceTimersByTime(25)
  stop()
  expect(beats.map(([, count]) => count)).toEqual([0, 20, 21])
  for (const [time, count] of beats) expect(time).toBeCloseTo(0.1 + count * 0.5, 6)
})

/** Mix clicks into the audio, as the microphone hears them. */
const withClicks = (audio: Float32Array, bpm: number, loudness: number) => {
  for (let beat = 0, at = 0.2; at < audio.length / RATE - 0.1; beat++, at += 60 / bpm) {
    const start = Math.round(at * RATE)
    clickSamples(RATE, beat % 4 === 0).forEach((v, i) => { audio[start + i] += v * loudness })
  }
  return audio
}
test.each([1, 0.2])('clicks at loudness %d are never taken for notes', (loudness) => {
  for (const target of [[36], [60], [84], [48, 52, 55], [60, 64, 67], [48, 76]])
    for (const bpm of [60, 120, 240])
      expect(play([target], withClicks(render([], 5), bpm, loudness), { floor: FLOORS.high }), `${target} at ${bpm}`).toMatchObject({ step: 0, wrong: [] })
})
test('playing is followed over the clicks', () => {
  const steps = [[60], [64], [43], [60, 64, 67], [59, 62, 67], [48, 52, 55], [72]]
  for (const bpm of [72, 120, 240]) {
    const strikes = steps.flatMap((s, i) => s.map((midi) => ({ at: 0.5 + i * 0.9, midi, release: 1.15 + i * 0.9 })))
    expect(play(steps, withClicks(render(strikes, 7.5), bpm, 1)), `at ${bpm}`).toMatchObject({ step: steps.length, wrong: [] })
  }
})
