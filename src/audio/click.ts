/**
 * A metronome click. The microphone hears it, so all of it lies above the 4 kHz where the note detector
 * stops looking, and it fades in and out smoothly because a sudden edge would spread to lower pitches.
 */
export function clickSamples(sampleRate: number, accented: boolean): Float32Array<ArrayBuffer> {
  // Unrelated frequencies, so it sounds like a tick and not a note.
  const pitches = accented ? [6830, 7790, 8570, 9410] : [5870, 6610, 7230]
  const level = (accented ? 0.5 : 0.28) / pitches.length
  const out = new Float32Array(Math.round(sampleRate * 0.024))
  for (let i = 0; i < out.length; i++) {
    const shape = Math.sin((Math.PI * i) / out.length) ** 4
    for (const f of pitches) out[i] += level * shape * Math.sin((2 * Math.PI * f * i) / sampleRate)
  }
  return out
}
/** Sounds a click at `time` on the clock of `ctx`, through the speaker and into `also`. */
export function playClick(ctx: AudioContext, time: number, accented: boolean, also?: AudioNode | null) {
  const samples = clickSamples(ctx.sampleRate, accented)
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate)
  buffer.copyToChannel(samples, 0)
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.connect(ctx.destination)
  if (also) source.connect(also)
  source.start(time)
}
