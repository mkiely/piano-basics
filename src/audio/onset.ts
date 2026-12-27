import { FLOORS } from './detector.ts'
import { Spectrum } from './fft.ts'

/*
 * Finds when notes start, whatever their pitch. A struck string gets louder at many pitches at once within a few
 * milliseconds, so this compares spectra taken a moment apart and adds up only what grew. Ringing notes fade, so they
 * don't count. It stops looking at 4 kHz, as the note detector does, because the metronome's click lies above that.
 */

const MIN_HZ = 100
const MAX_HZ = 4000
/** Seconds from one spectrum to the next, and how many of them apart the two compared are. */
const HOP = 0.005
const APART = 4
/** A start is where the growth is greatest within this many spectra either way. */
const AROUND = 7
/** Seconds before another start is believed. Hammer noise and a chord's uneven fingers come within it. */
const CLOSEST = 0.1
/** How much of the sound must be new. A key struck again while it rings adds less than one struck in silence. */
const NEW = 0.16
/** How far the growth must stand out from the room's usual flicker. */
const STANDS_OUT = 5
/** Spectra to hear before believing anything, to know the room. A tenth of a second. */
const LEARN = 20
/** Seconds of sound looked at again on each call, at most. Longer gaps than this lose notes. */
const REACH = 0.4

export class OnsetFinder {
  /** Number of samples `process` expects. */
  readonly size: number
  private readonly spectrum: Spectrum
  private readonly hop: number
  private readonly bins: [number, number]
  private readonly sampleRate: number
  private readonly floor: number
  /** Everything up to here has been judged. */
  private done = -Infinity
  private last = -Infinity
  /** Recent growth, to know what is usual. */
  private usual: number[] = []

  constructor(sampleRate: number, floor = FLOORS.normal) {
    this.sampleRate = sampleRate
    this.floor = floor
    this.spectrum = new Spectrum(sampleRate > 50000 ? 4096 : 2048)
    this.hop = Math.round(sampleRate * HOP)
    this.size = this.spectrum.size + this.hop * Math.round(REACH / HOP)
    const hz = sampleRate / this.spectrum.size
    this.bins = [Math.ceil(MIN_HZ / hz), Math.floor(MAX_HZ / hz)]
  }

  /** `now` is the time of the newest sample, in seconds. Gives the times of notes that started since the last call. */
  process(samples: Float32Array, now: number): number[] {
    const { hop, sampleRate, spectrum } = this
    const step = hop / sampleRate
    /** When a start in the middle of the comparison happened, for the spectrum that ends `k` hops ago. */
    const timeOf = (k: number) => now - (k + APART / 2) * step - spectrum.size / 2 / sampleRate
    const most = Math.floor((samples.length - spectrum.size) / hop) - APART - AROUND
    if (this.done === -Infinity) this.done = timeOf(AROUND)
    const oldest = Math.min(most, Math.ceil((timeOf(0) - this.done) / step) + AROUND)
    const spectra = Array.from({ length: oldest + AROUND + APART + 1 }, (_, k) => {
      const out = new Float32Array(this.bins[1] + 1)
      spectrum.compute(samples.subarray(0, samples.length - k * hop), out)
      return out
    })
    const growth = Array.from({ length: oldest + AROUND + 1 }, (_, k) => this.growth(spectra[k], spectra[k + APART]))

    const found: number[] = []
    for (let k = oldest; k >= AROUND; k--) {
      const time = timeOf(k)
      if (time <= this.done) continue
      this.done = time
      const { sum, share, most: peak } = growth[k]
      const sorted = [...this.usual].sort((a, b) => a - b)
      const usual = sorted[sorted.length >> 1] ?? 0
      this.usual.push(sum)
      if (this.usual.length > 200) this.usual.shift()
      if (sorted.length < LEARN || peak < this.floor || share < NEW || sum < STANDS_OUT * usual || time - this.last < CLOSEST) continue
      if (growth.slice(k - AROUND, k + AROUND + 1).some((g) => g.sum > sum)) continue
      this.last = time
      found.push(time)
    }
    return found
  }

  private growth(after: Float32Array, before: Float32Array) {
    let [sum, all, most] = [0, 0, 0]
    for (let b = this.bins[0]; b <= this.bins[1]; b++) {
      const more = after[b] - before[b]
      all += after[b]
      if (more <= 0) continue
      sum += more
      most = Math.max(most, more)
    }
    return { sum, share: all ? sum / all : 0, most }
  }
}
