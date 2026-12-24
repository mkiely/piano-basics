import { OnsetFinder } from '../src/audio/onset.ts'
import { RATE } from './piano.ts'

/** Feed audio to the finder as the app does, a little at a time and not quite evenly. */
export function starts(audio: Float32Array): number[] {
  const finder = new OnsetFinder(RATE)
  const padded = new Float32Array(audio.length + finder.size)
  padded.set(audio, finder.size)
  const found: number[] = []
  let turn = 0
  for (let end = finder.size; end <= padded.length; end += Math.round(RATE * [0.033, 0.041, 0.034, 0.09][turn++ % 4]))
    found.push(...finder.process(padded.subarray(end - finder.size, end), (end - finder.size) / RATE))
  return found
}
