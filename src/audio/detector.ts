import { frequency } from '../music/theory.ts'
import { Spectrum } from './fft.ts'

/*
 * The app always knows which notes it is waiting for, so this verifies those
 * notes instead of transcribing everything it hears:
 *
 *  1. Take a spectrum and subtract what was already ringing when the step
 *     began, leaving only newly struck sound.
 *  2. Reduce that to spectral peaks.
 *  3. Each expected note must show its own harmonics, and the expected notes
 *     together must account for nearly all of the peaks. Anything left over is
 *     a wrong or extra note.
 */

interface Peak { f: number; amp: number }

/**
 * The quietest peak treated as sound (full scale = 1), for each sensitivity in the settings. Low, because soft playing can reach
 * a microphone without auto gain very faintly. Room noise is kept out by comparing each peak with the sound around it.
 */
export const FLOORS = { low: 0.0008, normal: 0.0001, high: 0.00003 }

export interface DetectorOptions {
  tuningCents?: number
  /** Quietest peak amplitude treated as sound (full scale = 1). */
  floor?: number
}

export interface Reading {
  /** RMS of the newest audio. */
  level: number
  /** Expected notes sounding right now. */
  present: number[]
  correct: boolean
  /** Set once when a wrong note is confirmed. */
  wrong: number | null
}

const LOWEST = 33
const HIGHEST = 90
const MAX_HZ = 4000
const MIN_HZ = 55
const RING_MARGIN = 1.4
// One note of a chord can be far quieter than the rest, from uneven touch or a room that weakens its pitch. These are
// shares of the loudest peak.
const CHORD_PEAK = 0.006
const CHORD_NOTE = 0.012
/** How often to call `process`, in milliseconds. Looking less often makes every note later, because a note is only confirmed at a look. */
export const LOOK_MS = 16
// Just under two looks, so that a timer running slightly early doesn't cost a third.
const CONFIRM_CORRECT_MS = 30
/** How much of the way the background moves towards the sound in each millisecond. */
const DRIFT = 0.002 / 35
const CONFIRM_WRONG_MS = 170

const cents = (a: number, b: number) => 1200 * Math.log2(a / b)
const max = (values: number[]) => values.reduce((m, v) => Math.max(m, v), 0)

export class Detector {
  /** Number of samples `process` expects. */
  readonly size: number
  private readonly long: Spectrum
  private readonly short: Spectrum
  private spec: Spectrum
  private cur!: Float32Array
  private base!: Float32Array
  private target: number[] = []
  private previous = new Set<number>()
  private holding = false
  private settleUntil: number | null = null
  private needsBase = true
  private lastLook = 0
  private correctSince: number | null = null
  private wrongNote: number | null = null
  private wrongSince = 0
  private reported = new Set<number>()
  private readonly sampleRate: number
  private tuning: number
  private floor: number

  constructor(sampleRate: number, options: DetectorOptions = {}) {
    this.sampleRate = sampleRate
    this.size = sampleRate > 50000 ? 32768 : 16384
    this.long = new Spectrum(this.size)
    this.short = new Spectrum(this.size / 2)
    this.spec = this.short
    this.tuning = options.tuningCents ?? 0
    this.floor = options.floor ?? FLOORS.normal
    this.setTarget([])
  }

  /**
   * Start waiting for `target`. `previous` holds the notes just played, which may still be ringing.
   * `held` are notes the player is keeping down. They ring on throughout, and aren't checked.
   */
  setTarget(target: number[], previous: number[] = [], held: number[] = []) {
    this.target = target
    this.previous = new Set([...previous, ...held])
    this.holding = held.length > 0
    // Low notes and close bass chords need finer frequency resolution than the short window gives.
    const lowest = Math.min(...target, 127)
    this.spec = lowest < (target.length > 1 ? 55 : 48) ? this.long : this.short
    const bins = Math.ceil((MAX_HZ * 1.05 * this.spec.size) / this.sampleRate)
    this.cur = new Float32Array(bins)
    this.base = new Float32Array(bins)
    this.needsBase = true
    this.settleUntil = null
    this.correctSince = null
    this.wrongNote = null
    this.reported.clear()
  }

  process(samples: Float32Array, now: number): Reading {
    const level = loudness(samples)
    // By time, not by look, so that looking more often doesn't change it. Capped in case the timer stalls.
    const drift = DRIFT * Math.min(140, now - this.lastLook)
    this.lastLook = now
    this.spec.compute(samples, this.cur)
    const reading: Reading = { level, present: [], correct: false, wrong: null }

    if (this.settle(now)) return reading

    const { cur, base } = this
    for (let k = 0; k < cur.length; k++) {
      base[k] = cur[k] < base[k] ? cur[k] : base[k] + drift * (cur[k] - base[k])
    }

    const fresh = this.peaks(true)
    if (!fresh.length) {
      this.correctSince = null
      this.wrongNote = null
      this.reported.clear()
      return reading
    }

    // A note shared with the previous chord may simply be held down.
    const held = this.target.some((n) => this.previous.has(n)) ? this.peaks(false) : []
    reading.present = this.target.filter(
      (n) => this.sounds(n, fresh) || (this.previous.has(n) && this.sounds(n, held)),
    )
    const explained = this.explained(this.target, fresh)
    const heard = this.target.length === 1 ? this.identify(fresh) : null
    const correct =
      this.target.length > 0 &&
      reading.present.length === this.target.length &&
      explained >= 0.7 &&
      (heard === null || heard === this.target[0])

    if (correct) {
      this.wrongNote = null
      this.correctSince ??= now
      reading.correct = now - this.correctSince >= CONFIRM_CORRECT_MS
      return reading
    }
    this.correctSince = null
    if (this.target.length) reading.wrong = this.confirmWrong(this.findWrong(fresh, heard), now)
    return reading
  }

  /** What note is sounding, with no expectation. For the microphone check. */
  listen(samples: Float32Array): { level: number; midi: number | null } {
    this.spec = this.long
    const bins = Math.ceil((MAX_HZ * 1.05 * this.long.size) / this.sampleRate)
    if (this.cur.length !== bins) this.cur = new Float32Array(bins)
    this.spec.compute(samples, this.cur)
    return { level: loudness(samples), midi: this.identify(this.peaks(false)) }
  }

  /** How far the piano's A4 is from 440 Hz, in cents, or null if no A4 is sounding. */
  measureA4(samples: Float32Array): number | null {
    this.listen(samples)
    const all = this.peaks(false)
    const near = all.filter((p) => Math.abs(cents(p.f, 440)) < 80).sort((a, b) => b.amp - a.amp)[0]
    if (!near || near.amp < 0.4 * max(all.map((p) => p.amp))) return null
    return Math.round(cents(near.f, 440))
  }

  /** Learn what is already ringing. The analysis window needs time to fill, so keep the loudest value seen. */
  private settle(now: number): boolean {
    if (this.needsBase) {
      this.needsBase = false
      this.settleUntil = now + (this.spec === this.long ? 240 : 140)
      this.base.set(this.cur)
      return true
    }
    if (this.settleUntil === null) return false
    if (now >= this.settleUntil) {
      this.settleUntil = null
      return false
    }
    for (let k = 0; k < this.cur.length; k++) this.base[k] = Math.max(this.base[k], this.cur[k])
    return true
  }

  private findWrong(fresh: Peak[], heard: number | null): number | null {
    if (this.target.length === 1) {
      if (heard === null || heard === this.target[0] || this.previous.has(heard)) return null
      // The overtones of held notes swell and fade for as long as they are down. Reporting one would also
      // restart the background, which can swallow the right note.
      return this.holding && this.overtone(heard) ? null : heard
    }
    const loudest = max(fresh.map((p) => p.amp))
    const rest = fresh.filter((p) => !this.target.some((n) => this.harmonicOf(p.f, n) > 0))
    if (max(rest.map((p) => p.amp)) < 0.2 * loudest) return null
    const extra = this.identify(rest)
    if (extra === null || this.target.includes(extra) || this.previous.has(extra)) return null
    // Overtones of these notes, or of the last chord still ringing, can look like a high note, so don't call that a mistake.
    return this.overtone(extra) ? null : extra
  }

  /** Does this note lie on an overtone of the expected notes, or of ones that may still be ringing? */
  private overtone(midi: number): boolean {
    return [...this.target, ...this.previous].some((n) => {
      const ratio = 2 ** ((midi - n) / 12)
      return ratio > 1.5 && Math.abs(cents(ratio, Math.round(ratio))) < 60
    })
  }

  private confirmWrong(candidate: number | null, now: number): number | null {
    if (candidate === null || candidate !== this.wrongNote) {
      this.wrongNote = candidate
      this.wrongSince = now
      return null
    }
    if (now - this.wrongSince < CONFIRM_WRONG_MS || this.reported.has(candidate)) return null
    this.reported.add(candidate)
    if (this.target.length === 1) {
      // Fold the wrong note into the background so the right one stands out even if this is still held.
      this.needsBase = true
      this.wrongNote = null
      this.reported.clear()
    }
    return candidate
  }

  private peaks(novelOnly: boolean): Peak[] {
    const { cur, base } = this
    const hz = this.sampleRate / this.spec.size
    const from = Math.max(2, Math.floor(MIN_HZ / hz))
    const to = Math.min(cur.length - 2, Math.ceil(MAX_HZ / hz))
    let loudest = 0
    for (let k = from; k < to; k++) loudest = Math.max(loudest, cur[k])
    const threshold = Math.max(this.floor, (this.target.length > 1 ? CHORD_PEAK : 0.012) * loudest)
    const found: Peak[] = []
    for (let k = from; k < to; k++) {
      const v = cur[k]
      if (v < threshold || v < cur[k - 1] || v <= cur[k + 1]) continue
      const amp = novelOnly ? v - RING_MARGIN * Math.max(base[k - 1], base[k], base[k + 1]) : v
      if (amp < threshold || v < 5 * this.localMedian(k)) continue
      const a = Math.log(cur[k - 1] + 1e-12)
      const b = Math.log(v + 1e-12)
      const c = Math.log(cur[k + 1] + 1e-12)
      const shift = (0.5 * (a - c)) / (a - 2 * b + c || 1)
      found.push({ f: (k + shift) * hz, amp })
    }
    return found
  }

  private localMedian(k: number): number {
    const slice = this.cur.slice(Math.max(1, k - 30), k + 31).sort()
    return slice[slice.length >> 1]
  }

  /** Harmonic number of `midi` that lies at frequency `f`, or 0. Allows for piano strings running slightly sharp. */
  private harmonicOf(f: number, midi: number): number {
    const f0 = frequency(midi, this.tuning)
    const h = Math.round(f / f0)
    if (h < 1 || h > 16) return 0
    return Math.abs(cents(f, f0 * h * Math.sqrt(1 + 0.0004 * h * h))) <= 35 + 1.5 * h ? h : 0
  }

  private partials(midi: number, peaks: Peak[], count: number): number[] {
    const amps = new Array<number>(count).fill(0)
    for (const p of peaks) {
      const h = this.harmonicOf(p.f, midi)
      if (h && h <= count) amps[h - 1] = Math.max(amps[h - 1], p.amp)
    }
    return amps
  }

  private sounds(midi: number, peaks: Peak[]): boolean {
    // Only count harmonics no other expected note could have made. Otherwise
    // E3 and G3 alone would supply enough shared harmonics to fake a C3.
    const others = this.target.filter((n) => n !== midi)
    const own = peaks.filter((p) => !others.some((n) => this.harmonicOf(p.f, n) > 0))
    const amps = this.partials(midi, own, 6)
    const strongest = max(amps)
    const loudest = max(peaks.map((p) => p.amp))
    if (strongest < (others.length ? CHORD_NOTE : 0.05) * loudest) return false
    if (midi >= 55) {
      if (amps[0] >= 0.06 * strongest) return true
      // A room can also cancel the fundamental of one note in a chord. Its odd harmonics don't fit the same note an octave up.
      if (others.length && Math.max(amps[2], amps[4]) >= 0.05 * loudest && amps.filter((a) => a > 0).length >= 2) return true
      // Replaying a note under the pedal can cancel its own ringing fundamental,
      // so it shows no rise there. The other harmonics still do.
      return this.ringing(midi) && amps[1] > 0 && Math.max(amps[2], amps[4]) > 0
    }
    if (others.length) return amps.filter((a) => a > 0).length >= 2
    // Small microphones lose low fundamentals, so accept other odd harmonics,
    // which the same note an octave up would not produce.
    const odd = Math.max(amps[0], amps[2], amps[4])
    return odd >= 0.1 * strongest && amps.filter((a) => a > 0).length >= (midi < 43 ? 3 : 2)
  }

  /** Was the fundamental already sounding when this step began? */
  private ringing(midi: number): boolean {
    const k = Math.round((frequency(midi, this.tuning) * this.spec.size) / this.sampleRate)
    return Math.max(this.base[k - 1], this.base[k], this.base[k + 1]) > this.floor
  }

  private explained(notes: number[], peaks: Peak[]): number {
    let total = 0
    let matched = 0
    for (const p of peaks) {
      total += p.amp
      if (notes.some((n) => this.harmonicOf(p.f, n) > 0)) matched += p.amp
    }
    return total ? matched / total : 0
  }

  /** Best single-note explanation of the peaks, or null when none fits well. */
  private identify(peaks: Peak[]): number | null {
    if (!peaks.length) return null
    let best: number | null = null
    let bestScore = 0
    for (let midi = LOWEST; midi <= HIGHEST; midi++) {
      const explained = this.explained([midi], peaks)
      if (explained < 0.6) continue
      const amps = this.partials(midi, peaks, 5)
      const complete = amps.reduce((s, a, i) => s + (a > 0 ? 1 / (i + 1) : 0), 0) / 2.2833
      const score = explained * (0.4 + 0.6 * complete)
      if (score > bestScore) [best, bestScore] = [midi, score]
    }
    return best
  }
}

/** How loud the latest sound is, as a root mean square. */
export function loudness(samples: Float32Array, count = 2048): number {
  let sum = 0
  for (let i = samples.length - count; i < samples.length; i++) sum += samples[i] ** 2
  return Math.sqrt(sum / count)
}
