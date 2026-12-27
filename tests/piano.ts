import { Detector, LOOK_MS, type DetectorOptions } from '../src/audio/detector.ts'

export const RATE = 48000
/** How long a released note takes to fade, in samples. */
const RELEASE = 0.06 * RATE
export interface Strike { at: number; midi: number; gain?: number; release?: number }
export interface Room { noise?: number; lowCut?: number; detune?: number; seed?: number }

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Piano-like audio: stretched harmonics that decay at different rates, hammer noise, hiss, small-mic bass loss. */
export function render(strikes: Strike[], seconds: number, room: Room = {}): Float32Array {
  const out = new Float32Array(Math.ceil(seconds * RATE))
  const random = rng(room.seed ?? 1)
  const lowCut = room.lowCut ?? 150
  for (const s of strikes) {
    const f0 = 440 * 2 ** ((s.midi - 69 + (room.detune ?? 0) / 100) / 12)
    const start = Math.floor(s.at * RATE)
    const releaseAt = s.release === undefined ? Infinity : s.release * RATE
    const inharmonicity = 0.0002 * 2 ** ((s.midi - 48) / 18)
    for (let h = 1; h <= 12; h++) {
      const f = f0 * h * Math.sqrt(1 + inharmonicity * h * h)
      if (f > 9000) break
      const mic = 1 / Math.sqrt(1 + (lowCut / f) ** 4)
      const amp = 0.12 * (s.gain ?? 1) * mic * h ** -1.2 * (0.5 + random())
      const decay = (0.5 + (f / 1000) * 0.9) / RATE
      const w = (2 * Math.PI * f) / RATE
      const phase = random() * 6.283
      // Each sample is the one before, turned and faded a little. That is many times faster than a sine and exponentials for each.
      let [sin, cos] = [amp * Math.sin(phase), amp * Math.cos(phase)]
      const run = (from: number, to: number, fade: number) => {
        const [turnSin, turnCos] = [fade * Math.sin(w), fade * Math.cos(w)]
        for (let i = from; i < to; i++) {
          const t = i - start
          out[i] += t < 200 ? (sin * t) / 200 : sin
          const next = sin * turnCos + cos * turnSin
          cos = cos * turnCos - sin * turnSin
          sin = next
        }
      }
      const fade = Math.exp(-decay)
      const damped = Math.min(out.length, Math.max(start, Math.floor(releaseAt) + 1))
      run(start, damped, fade)
      if (damped === out.length) continue
      const already = Math.exp(-(damped - releaseAt) / RELEASE)
      sin *= already
      cos *= already
      // Until it is down to a ten-thousandth.
      run(damped, Math.min(out.length, Math.floor(releaseAt + RELEASE * Math.log(1e4)) + 1), fade * Math.exp(-1 / RELEASE))
    }
    for (let i = start; i < Math.min(out.length, start + 1500); i++) {
      out[i] += 0.02 * (s.gain ?? 1) * (random() - 0.5) * Math.exp(-(i - start) / 400)
    }
  }
  const noise = room.noise ?? 0.002
  for (let i = 0; i < out.length; i++) out[i] += noise * (random() * 2 - 1)
  return out
}

/**
 * A chord as an ordinary piano sounds in an ordinary room: uneven touch, strings slightly out of tune with each other, and a room that
 * strengthens some overtones and weakens others. `spread` is how uneven the overtones are, in tenths of a bel.
 */
export function roughChord(notes: number[], seed: number, spread = 8, lowCut = 300): Float32Array {
  const r = rng(seed)
  const out = new Float32Array(RATE * 1.6)
  const uneven = (by: number) => 10 ** (((r() + r() + r() - 1.5) * by) / 10)
  notes.forEach((midi, i) => {
    const start = Math.floor(RATE * (0.3 + i * 0.02 * r()))
    const gain = 0.05 * uneven(6)
    const f0 = 440 * 2 ** ((midi - 69 + (r() - 0.5) * 0.12) / 12)
    const inharmonicity = 0.0002 * 2 ** ((midi - 48) / 18)
    for (let h = 1; h <= 14; h++) {
      const f = f0 * h * Math.sqrt(1 + inharmonicity * h * h)
      if (f > 9000) break
      const amp = (gain * uneven(spread) * h ** -1.1) / Math.sqrt(1 + (lowCut / f) ** 4) / 3
      const [fast, slow] = [(2.5 + f / 400) / RATE, (0.4 + f / 2500) / RATE]
      for (const cents of [0, (r() - 0.5) * 3, (r() - 0.5) * 3]) {
        const w = (2 * Math.PI * f * 2 ** (cents / 1200)) / RATE
        const phase = r() * 0.8
        // Worked out from the sample before, as in `render`.
        const [turnSin, turnCos, fadeFast, fadeSlow] = [Math.sin(w), Math.cos(w), Math.exp(-fast), Math.exp(-slow)]
        let [sin, cos, first, second] = [Math.sin(phase), Math.cos(phase), 0.75 * amp, 0.25 * amp]
        for (let k = start; k < out.length; k++) {
          const t = k - start
          out[k] += (t < 200 ? t / 200 : 1) * (first + second) * sin
          const next = sin * turnCos + cos * turnSin
          cos = cos * turnCos - sin * turnSin
          sin = next
          first *= fadeFast
          second *= fadeSlow
        }
      }
    }
  })
  for (let k = 0; k < out.length; k++) out[k] += 0.0005 * (r() * 2 - 1)
  return out
}

interface Result { step: number; acceptedAt: number[]; wrong: { step: number; midi: number; at: number }[] }

/** Feed audio through the detector the way a lesson does, moving on after each correct step. */
export function play(steps: number[][], audio: Float32Array, options?: DetectorOptions, held: (i: number) => number[] = () => [],
  previous: (i: number) => number[] = (i) => steps[i]): Result {
  const d = new Detector(RATE, options)
  const padded = new Float32Array(audio.length + d.size)
  padded.set(audio, d.size)
  const result: Result = { step: 0, acceptedAt: [], wrong: [] }
  d.setTarget(steps[0], [], held(0))
  const hop = Math.round(RATE * LOOK_MS / 1000)
  for (let end = d.size; end <= padded.length; end += hop) {
    const t = (end - d.size) / RATE
    const r = d.process(padded.subarray(end - d.size, end), t * 1000)
    if (r.wrong !== null) result.wrong.push({ step: result.step, midi: r.wrong, at: t })
    if (r.correct) {
      result.acceptedAt.push(t)
      result.step++
      if (result.step >= steps.length) break
      d.setTarget(steps[result.step], previous(result.step - 1), held(result.step))
    }
  }
  return result
}
