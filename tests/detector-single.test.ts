import { expect, test } from 'vitest'
import { play, render } from './piano.ts'

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

for (const lowCut of [80, 250]) {
  test(`accepts every note C2–C6, mic low cut ${lowCut} Hz`, () => {
    const bad: string[] = []
    for (const midi of range(36, 84)) {
      const r = play([[midi]], render([{ at: 0.5, midi }], 1.6, { lowCut, seed: midi }))
      if (r.step !== 1 || r.wrong.length) bad.push(`${midi}: ${JSON.stringify(r)}`)
      else if (r.acceptedAt[0] - 0.5 > 0.4) bad.push(`${midi}: slow ${r.acceptedAt[0] - 0.5}`)
    }
    expect(bad).toEqual([])
  })
}

test('rejects and names wrong notes, including octaves', () => {
  const bad: string[] = []
  for (const target of range(36, 84).filter((m) => m % 3 === 0)) {
    for (const off of [-24, -12, -7, -2, -1, 1, 2, 5, 7, 12, 19]) {
      const midi = target + off
      if (midi < 36 || midi > 84) continue
      const r = play([[target]], render([{ at: 0.5, midi }], 1.6, { seed: midi * 7 + target }))
      if (r.step !== 0) bad.push(`want ${target} played ${midi}: accepted`)
      else if (r.wrong[0]?.midi !== midi) bad.push(`want ${target} played ${midi}: said ${r.wrong[0]?.midi}`)
    }
  }
  expect(bad).toEqual([])
})
