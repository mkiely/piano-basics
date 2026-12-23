import { describe, expect, test } from 'vitest'
import { THEMES } from '../src/data.ts'
import css from '../src/styles.css?raw'

type Rgb = number[]
const linear = (hex: string): Rgb =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
const times = (m: number[][], c: Rgb) => m.map((row) => row.reduce((sum, v, i) => sum + v * c[i], 0))

const contrast = (a: string, b: string) => {
  const [low, high] = [a, b].map((h) => times([[0.2126, 0.7152, 0.0722]], linear(h))[0]).sort((p, q) => p - q)
  return (high + 0.05) / (low + 0.05)
}

// Full red-green and blue-yellow colour blindness, from Machado, Oliveira and Fernandes (2009).
const SIGHT = {
  typical: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
}
const oklab = (c: Rgb) => times(
  [[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]],
  times([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], c).map(Math.cbrt),
)
/** How different two colours look, about 0 to 100. */
const difference = (a: string, b: string, sight: number[][]) => {
  const [p, q] = [a, b].map((h) => oklab(times(sight, linear(h)).map((v) => Math.min(1, Math.max(0, v)))))
  return 100 * Math.hypot(...p.map((v, i) => v - q[i]))
}

const colours = (theme: string) => {
  const start = css.indexOf(theme === 'light' ? ':root {' : `[data-theme='${theme}'] {`)
  expect(start).toBeGreaterThanOrEqual(0)
  return Object.fromEntries([...css.slice(start, css.indexOf('}', start)).matchAll(/--([\w-]+): (#\w{6});/g)].map((m) => [m[1], m[2]]))
}

describe.each(Object.keys(THEMES).filter((t) => t !== 'device'))('%s theme', (theme) => {
  const c = colours(theme)
  test('sets every colour', () => {
    expect(Object.keys(c)).toEqual(Object.keys(colours('light')))
  })
  test.each(Object.entries(SIGHT))('right and wrong notes look different with %s sight', (_, sight) => {
    expect(difference(c.good, c.bad, sight)).toBeGreaterThan(15)
  })
  test('text and notes stand out', () => {
    for (const text of ['ink', 'muted', 'good', 'bad']) for (const back of ['ground', 'sheet']) expect(contrast(c[text], c[back]), `${text} on ${back}`).toBeGreaterThan(4.5)
    for (const note of ['ink', 'good', 'bad']) expect(contrast(c[note], c.tint), note).toBeGreaterThan(4)
    // Chart lines and dots.
    expect(contrast(c.felt, c.sheet)).toBeGreaterThan(3)
    expect(contrast(c['on-felt'], c.felt)).toBeGreaterThan(4.5)
    expect(contrast(c['key-black'], c['key-show'])).toBeGreaterThan(4.5)
  })
  test('the key to play stands out from the others', () => {
    for (const sight of Object.values(SIGHT)) for (const key of ['key-white', 'key-black']) expect(difference(c['key-show'], c[key], sight), key).toBeGreaterThan(20)
  })
})
