import { frequency } from '../music/theory.ts'
import { clickSamples } from './click.ts'
import { readNewest } from './newest.ts'

export const simulated = import.meta.env.DEV && new URLSearchParams(location.search).has('sim')
/** Samples the analyser keeps, and so the most that `read` can give. */
const KEPT = 32768
export type MicError = 'denied' | 'missing' | 'insecure' | 'failed'

/** Owns the microphone. Audio is analysed in memory and never recorded or sent anywhere. */
class Mic {
  private ctx: AudioContext | null = null
  private stream: MediaStream | null = null
  private analyser: AnalyserNode | null = null
  // Held so the browser can't garbage-collect it mid-lesson.
  private source: MediaStreamAudioSourceNode | null = null
  private readonly all = new Float32Array(KEPT)
  private lastSound = 0
  private allowed = false
  private starting: Promise<void> | null = null
  private idle: ReturnType<typeof setTimeout> | undefined
  /** Called when the browser or system takes the microphone away. */
  onlost: (() => void) | null = null

  get running() { return !!this.analyser && this.ctx?.state === 'running' }
  /** The input the browser chose, such as "MacBook Pro Microphone". */
  get device() { return this.stream?.getAudioTracks()[0]?.label ?? '' }
  /**
   * True when only digital silence is arriving. A working microphone always
   * picks up some hiss, so this means it is muted or blocked by the system.
   */
  get silent() { return !simulated && this.running && performance.now() - this.lastSound > 1500 }
  get sampleRate() { return this.ctx?.sampleRate ?? 48000 }

  /** The audio clock, in seconds. Stands still while the microphone is off. */
  get time() { return this.ctx?.currentTime ?? 0 }
  /** Seconds between scheduling a sound and hearing it, where the browser knows. */
  get delay() { return this.ctx?.outputLatency || 0 }

  /** Whether the mic can probably open without asking: already used this visit, or always allowed for this site. */
  async remembered(): Promise<boolean> {
    if (this.allowed) return true
    if (simulated) return false
    try {
      return (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state === 'granted'
    } catch {
      return false
    }
  }

  start(): Promise<void> {
    clearTimeout(this.idle)
    if (this.running) return Promise.resolve()
    this.starting ??= this.open().finally(() => { this.starting = null })
    return this.starting
  }

  private async open() {
    this.stop()
    if (!simulated && !navigator.mediaDevices?.getUserMedia) throw 'insecure' satisfies MicError
    try {
      // Open the microphone before creating the audio context. Safari can switch
      // sample rate when capture starts, which leaves an older context silent.
      if (!simulated) {
        // Voice clean-up filters treat held piano notes as background noise.
        this.stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        })
      }
      const ctx = new AudioContext()
      this.ctx = ctx
      const analyser = ctx.createAnalyser()
      analyser.fftSize = KEPT
      if (this.stream) {
        this.source = ctx.createMediaStreamSource(this.stream)
        this.source.connect(analyser)
        this.stream.getAudioTracks()[0].addEventListener('ended', () => { this.stop(); this.onlost?.() })
      }
      // Safari only runs nodes that lead to an output, so route through silence.
      const mute = ctx.createGain()
      mute.gain.value = 0
      analyser.connect(mute).connect(ctx.destination)
      // A blocked context never settles resume(), so don't wait for ever.
      await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 2000))])
      if (ctx.state !== 'running') throw new Error('Audio is blocked')
      // Safari interrupts audio for calls, Siri and so on.
      ctx.addEventListener('statechange', () => {
        if (this.ctx === ctx && ctx.state !== 'running') void ctx.resume().catch(() => {})
      })
      this.lastSound = performance.now()
      this.analyser = analyser
      this.allowed = true
    } catch (error) {
      console.error('Microphone did not start:', error)
      this.stop()
      const name = (error as DOMException).name
      throw (name === 'NotAllowedError' ? 'denied' : name === 'NotFoundError' ? 'missing' : 'failed') satisfies MicError
    }
  }

  stop() {
    clearTimeout(this.idle)
    this.stream?.getTracks().forEach((t) => t.stop())
    void this.ctx?.close().catch(() => {})
    this.ctx = this.stream = this.analyser = this.source = null
  }

  /** Keep the mic briefly between lessons, since some phones ask permission every time it opens. */
  release() {
    clearTimeout(this.idle)
    this.idle = setTimeout(() => this.stop(), 120_000)
  }

  /** The newest samples, as many as fit in `buffer`. */
  read(buffer: Float32Array) {
    if (this.analyser) readNewest(this.analyser, this.all, buffer)
    for (let i = buffer.length - 2048; i < buffer.length; i++)
      if (Math.abs(buffer[i]) > 1e-6) {
        this.lastSound = performance.now()
        return
      }
  }

  /** Sound a metronome click at `time` on the audio clock. */
  click(time: number, accented: boolean) {
    const { ctx, analyser } = this
    if (!ctx) return
    const samples = clickSamples(ctx.sampleRate, accented)
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate)
    buffer.copyToChannel(samples, 0)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    if (simulated && analyser) source.connect(analyser)
    source.start(time)
  }

  /** Play notes through the speaker. In simulation they go to the detector as well. */
  sound(midis: number[], seconds = 1.2) {
    const { ctx, analyser } = this
    if (!ctx) return
    midis.forEach((midi) => {
      const f0 = frequency(midi)
      for (let h = 1; h <= 8; h++) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        const t = ctx.currentTime
        osc.frequency.value = f0 * h * Math.sqrt(1 + 0.0004 * h * h)
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime((0.16 / midis.length ** 0.5) * h ** -1.4, t + 0.006)
        gain.gain.exponentialRampToValueAtTime(1e-4, t + seconds / (1 + h * 0.08))
        osc.connect(gain).connect(ctx.destination)
        if (simulated && analyser) gain.connect(analyser)
        osc.start(t)
        osc.stop(t + seconds)
      }
    })
  }
}

export const mic = new Mic()
if (simulated) Object.assign(window, { sim: (...m: number[]) => mic.sound(m) })
