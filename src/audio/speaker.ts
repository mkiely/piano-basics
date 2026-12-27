import { playClick } from './click.ts'

/** Safari's way to say what sound is for. Not in TypeScript's types yet. */
const session = (navigator as { audioSession?: { type: string } }).audioSession

/** An audio clock with clicks for music that isn't listened to. It never opens the microphone. */
class Speaker {
  private ctx: AudioContext | null = null

  /** In seconds. */
  get time() { return this.ctx?.currentTime ?? 0 }
  /** Seconds between scheduling a sound and hearing it, where the browser knows. */
  get delay() { return this.ctx?.outputLatency || 0 }

  /** Call it from a tap, or the browser may refuse. Gives whether the clock runs. */
  async start(): Promise<boolean> {
    try {
      // Otherwise an iPhone or iPad with its ring switch on silent mutes the click. The microphone can't open while this is set.
      if (session) session.type = 'playback'
      const ctx = (this.ctx ??= new AudioContext())
      // A blocked context never settles resume(), so don't wait for ever.
      await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 2000))])
      return this.ctx === ctx && ctx.state === 'running'
    } catch {
      return false
    }
  }
  click(time: number, accented: boolean) {
    if (this.ctx) playClick(this.ctx, time, accented)
  }
  stop() {
    void this.ctx?.close().catch(() => {})
    this.ctx = null
    if (session) session.type = 'auto'
  }
}

export const speaker = new Speaker()
