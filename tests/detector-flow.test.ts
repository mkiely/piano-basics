import { expect, test } from 'vitest'
import { play, render, rng, type Strike } from './piano.ts'

const tune = (steps: number[][], gap: number, hold: number, seed = 5) => {
  const strikes: Strike[] = steps.flatMap((s, i) =>
    s.map((midi) => ({ at: 0.5 + i * gap, midi, release: 0.5 + i * gap + hold })))
  return render(strikes, 1 + steps.length * gap, { seed })
}
const scale = [60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60].map((m) => [m])

test('follows a legato scale without false alarms', () => {
  const r = play(scale, tune(scale, 0.6, 0.65))
  expect(r.wrong).toEqual([])
  expect(r.step).toBe(scale.length)
})
test('follows a scale with the pedal down', () => {
  const r = play(scale, tune(scale, 0.7, 99))
  expect(r.wrong).toEqual([])
  expect(r.step).toBe(scale.length)
})
test('follows random leaps, octaves included', () => {
  const random = rng(9)
  const steps = [[60], [72], [60], [48], [60]]
  while (steps.length < 40) {
    const m = 43 + Math.floor(random() * 36)
    if (m !== steps.at(-1)![0]) steps.push([m])
  }
  const r = play(steps, tune(steps, 0.8, 0.7))
  expect(r.wrong).toEqual([])
  expect(r.step).toBe(steps.length)
})
test('follows a progression, with shared notes held or replayed', () => {
  const steps = [[60, 64, 67], [60, 65, 69], [59, 62, 67], [60, 64, 67], [60, 64, 69]]
  expect(play(steps, tune(steps, 1.2, 0.9))).toMatchObject({ step: 5, wrong: [] })
  const held = render([
    { at: 0.5, midi: 60 }, { at: 0.5, midi: 64, release: 1.6 }, { at: 0.5, midi: 67, release: 1.6 },
    { at: 1.7, midi: 65 }, { at: 1.7, midi: 69 },
  ], 3)
  expect(play(steps.slice(0, 2), held)).toMatchObject({ step: 2, wrong: [] })
})
test('one long note does not count twice', () => {
  const r = play([[60], [72]], render([{ at: 0.5, midi: 60 }], 5))
  expect(r).toMatchObject({ step: 1, wrong: [] })
})
test('recovers when the right note follows a held wrong one', () => {
  const r = play([[65]], render([{ at: 0.5, midi: 64 }, { at: 1.4, midi: 65 }], 2.6))
  expect(r.step).toBe(1)
  expect(r.wrong.map((w) => w.midi)).toEqual([64])
})
test('ignores silence and hiss', () => {
  expect(play([[60]], render([], 4, { noise: 0.01 }))).toMatchObject({ step: 0, wrong: [] })
})
test('handles a piano that is flat, once tuned to it', () => {
  const steps = [[60], [64], [67]]
  const strikes = steps.map(([midi], i) => ({ at: 0.5 + i * 0.8, midi, release: 1.2 + i * 0.8 }))
  const r = play(steps, render(strikes, 3.2, { detune: -45 }), { tuningCents: -45 })
  expect(r).toMatchObject({ step: 3, wrong: [] })
})
