/** Hann-windowed magnitude spectrum, scaled so a steady sine of amplitude A peaks near A. */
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
    this.window = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size))
    this.cos = Float32Array.from({ length: size / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / size))
    this.sin = Float32Array.from({ length: size / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / size))
    this.rev = new Uint32Array(size)
    for (let i = 0; i < size; i++) this.rev[i] = (this.rev[i >> 1] >> 1) | (i & 1 ? size >> 1 : 0)
    this.re = new Float32Array(size)
    this.im = new Float32Array(size)
  }

  /** Reads the newest `size` samples of `input` and writes `out.length` bins. */
  compute(input: Float32Array, out: Float32Array) {
    const { size, re, im, rev, cos, sin } = this
    const offset = input.length - size
    for (let i = 0; i < size; i++) {
      re[rev[i]] = input[offset + i] * this.window[i]
      im[i] = 0
    }
    for (let half = 1; half < size; half *= 2) {
      const step = size / (2 * half)
      for (let start = 0; start < size; start += 2 * half) {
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
    for (let k = 0; k < out.length; k++) out[k] = (4 / size) * Math.hypot(re[k], im[k])
  }
}
