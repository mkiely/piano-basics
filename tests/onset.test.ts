import { expect, test } from 'vitest'
import { clickSamples } from '../src/audio/click.ts'
import { starts } from './onset-cases.ts'
import { RATE, render, type Strike } from './piano.ts'

/** One key played at each time, let go shortly before the next. */
const tap = (midi: number, times: number[], gain: (i: number) => number = () => 1): Strike[] =>
  times.map((at, i) => ({ at, midi, gain: gain(i), release: (times[i + 1] ?? at + 1) - 0.04 }))
/** Every strike is found once, and close to when it happened. */
function expectStarts(found: number[], times: number[], label: string) {
  expect(found.length, `${label}: ${found.map((t) => t.toFixed(2))}`).toBe(times.length)
  found.forEach((t, i) => expect(Math.abs(t - times[i]), `${label}, note ${i}`).toBeLessThan(0.015))
}
/** Quarters and eighths at 80 beats per minute, with a long note at the end. */
const RHYTHM = [0.5, 1.25, 1.625, 2, 2.75, 3.125, 3.5, 4.25]

test('finds each start of a repeated key, across the keyboard', () => {
  for (const midi of [36, 43, 48, 55, 60, 67, 72, 84]) expectStarts(starts(render(tap(midi, RHYTHM), 6)), RHYTHM, `key ${midi}`)
})
test('finds fast eighth notes', () => {
  const times = Array.from({ length: 12 }, (_, i) => 0.5 + i * 0.25)
  expectStarts(starts(render(tap(60, times), 4.5)), times, 'eighths at 120')
})
test('finds notes struck again while they still ring', () => {
  for (const midi of [48, 60, 72]) expectStarts(starts(render(RHYTHM.map((at) => ({ at, midi })), 6)), RHYTHM, `key ${midi}`)
})
test('finds quiet notes after loud ones, and quiet playing', () => {
  expectStarts(starts(render(tap(60, RHYTHM, (i) => (i % 2 ? 0.4 : 1)), 6)), RHYTHM, 'uneven')
  expectStarts(starts(render(tap(60, RHYTHM, () => 0.2), 6)), RHYTHM, 'quiet')
})
test('a long note fading is only one start', () => {
  for (const midi of [36, 41, 48, 60, 64, 72]) expectStarts(starts(render([{ at: 0.5, midi }], 6)), [0.5], `key ${midi}`)
})
test('a noisy room is not a rhythm', () => {
  for (const noise of [0.0005, 0.005, 0.02]) expect(starts(render([], 6, { noise })), `noise ${noise}`).toEqual([])
})
test('finds notes in a noisy room', () => {
  expectStarts(starts(render(tap(60, RHYTHM), 6, { noise: 0.01 })), RHYTHM, 'noisy')
})
test('the metronome is not heard, alone or over notes', () => {
  const withClicks = (audio: Float32Array) => {
    for (let i = 0; i < 8; i++) clickSamples(RATE, i % 4 === 0).forEach((v, n) => { audio[Math.round((0.5 + i * 0.75) * RATE) + n] += v })
    return audio
  }
  expect(starts(withClicks(render([], 7)))).toEqual([])
  const off = RHYTHM.map((t) => t + 0.12)
  expectStarts(starts(withClicks(render(tap(60, off), 7))), off, 'late notes under clicks')
})
