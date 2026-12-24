import { expect, test } from 'vitest'
import { readNewest } from '../src/audio/newest.ts'

test('reads the newest samples, though a browser gives a short buffer the oldest', () => {
  const heard = [1, 2, 3, 4, 5, 6, 7, 8]
  const analyser = { getFloatTimeDomainData: (out: Float32Array) => { out.forEach((_, i) => { out[i] = heard[i] }) } }
  const buffer = new Float32Array(3)
  readNewest(analyser, new Float32Array(heard.length), buffer)
  expect([...buffer]).toEqual([6, 7, 8])
})
