/**
 * Moves music smoothly. On every frame, sets `shown` to the beat being heard and calls `place`. `real` gives that beat by the audio clock,
 * or null before it is known, and `period` is the seconds one beat lasts. Returns a function that stops it.
 */
export function glide(real: () => number | null, period: number, shown: { current: number }, place: () => void): () => void {
  let before = performance.now()
  let settled = false
  let frame = requestAnimationFrame(function draw(now) {
    frame = requestAnimationFrame(draw)
    const passed = (now - before) / 1000
    before = now
    const beat = real()
    if (beat === null) return
    // The audio clock moves in small jumps on some devices, so follow the screen's and lean towards it.
    const smooth = shown.current + passed / period
    shown.current = !settled || Math.abs(beat - smooth) > 0.25 ? beat : smooth + (beat - smooth) * 0.1
    settled = true
    place()
  })
  return () => cancelAnimationFrame(frame)
}
