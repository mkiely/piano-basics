/**
 * Hann-windowed magnitude spectrum, scaled so a steady sine of amplitude A peaks near A.
 *
 * Sound has no imaginary part, so the even samples go in as the real part and the odd ones as the imaginary part of a
 * transform half as long, and are separated afterwards. That takes about half the work.
 */
export class Spectrum {
  readonly size: number
  private readonly window: Float32Array
  private readonly cos: Float32Array
  private readonly sin: Float32Array
  private readonly rev: Uint32Array
  private readonly re: Float32Array
  private readonly im: Float32Array

  constructor(size: number) {
    this.size = size
    const bits = Math.log2(size)
    if (!Number.isInteger(bits)) throw new Error('FFT size must be a power of two')
    const points = size / 2
    this.window = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size))
    this.cos = Float32Array.from({ length: points }, (_, i) => Math.cos((2 * Math.PI * i) / size))
    this.sin = Float32Array.from({ length: points }, (_, i) => -Math.sin((2 * Math.PI * i) / size))
    this.rev = new Uint32Array(points)
    for (let i = 0; i < points; i++) this.rev[i] = (this.rev[i >> 1] >> 1) | (i & 1 ? points >> 1 : 0)
    this.re = new Float32Array(points)
    this.im = new Float32Array(points)
  }

  /** Reads the newest `size` samples of `input` and writes `out.length` bins, at most half of `size`. */
  compute(input: Float32Array, out: Float32Array) {
    const { size, re, im, rev, cos, sin, window } = this
    const points = size / 2
    const offset = input.length - size
    for (let i = 0; i < points; i++) {
      const to = rev[i]
      re[to] = input[offset + 2 * i] * window[2 * i]
      im[to] = input[offset + 2 * i + 1] * window[2 * i + 1]
    }
    for (let half = 1; half < points; half *= 2) {
      const step = size / (2 * half)
      for (let start = 0; start < points; start += 2 * half) {
        for (let j = 0; j < half; j++) {
          const a = start + j
          const b = a + half
          const wr = cos[j * step]
          const wi = sin[j * step]
          const tr = re[b] * wr - im[b] * wi
          const ti = re[b] * wi + im[b] * wr
          re[b] = re[a] - tr
          im[b] = im[a] - ti
          re[a] += tr
          im[a] += ti
        }
      }
    }
    for (let k = 0; k < out.length; k++) {
      const m = (points - k) & (points - 1)
      const evenRe = (re[k] + re[m]) / 2
      const evenIm = (im[k] - im[m]) / 2
      const oddRe = (im[k] + im[m]) / 2
      const oddIm = (re[m] - re[k]) / 2
      const real = evenRe + oddRe * cos[k] - oddIm * sin[k]
      const imaginary = evenIm + oddRe * sin[k] + oddIm * cos[k]
      out[k] = (4 / size) * Math.sqrt(real * real + imaginary * imaginary)
    }
  }
}
