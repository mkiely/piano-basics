import { useEffect, useRef, useState } from 'react'
import { startClock } from '../audio/clock.ts'
import { mic } from '../audio/mic.ts'
import { MAX_BEATS, TEMPO } from '../data.ts'
import { update, useData } from '../store.ts'
import { MetronomeIcon } from './icons.tsx'

const setTempo = (tempo: number) => update({ tempo: Math.max(TEMPO.min, Math.min(TEMPO.max, tempo)) })

export interface Beat { count: number; inBar: number; accent: boolean }

/** Runs the metronome while it is on, and gives the current beat. Uses the microphone's audio clock, so call it only while that is on. */
export function useBeat(): Beat | null {
  const data = useData()
  const { metronomeOn: on, beatsPerBar, accent } = data
  const [count, setCount] = useState<number | null>(null)
  const settings = useRef(data)
  settings.current = data

  useEffect(() => {
    if (!on) return
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const stop = startClock(() => mic.time, () => 60 / settings.current.tempo, (time, n) => {
      const { accent, clickSound } = settings.current
      if (clickSound) mic.click(time, accent && n % beatsPerBar === 0)
      const timer = setTimeout(() => {
        timers.delete(timer)
        setCount(n)
      }, Math.max(0, time + mic.delay - mic.time) * 1000)
      timers.add(timer)
    })
    return () => {
      stop()
      timers.forEach(clearTimeout)
      setCount(null)
    }
  }, [on, beatsPerBar])

  if (count === null) return null
  const inBar = count % beatsPerBar
  return { count, inBar, accent: accent && inBar === 0 }
}

/** The number of the beat, flashing. */
export const MetronomeFace = ({ beat }: { beat: Beat }) => <b key={beat.count} className="beat" data-accent={beat.accent}>{beat.inBar + 1}</b>

/** The metronome button, which shows the beat, and its panel. */
export function Metronome({ beat }: { beat: Beat | null }) {
  const { metronomeOn: on, tempo, beatsPerBar, accent, clickSound } = useData()
  return (
    <>
      <button className="tool brief" popoverTarget="metronome" aria-label={on ? 'Metronome, on' : 'Metronome'} title="Metronome">
        {beat ? <MetronomeFace beat={beat} /> : <MetronomeIcon />}<span>Metronome</span>
      </button>
      <div id="metronome" className="panel" popover="auto" role="dialog" aria-label="Metronome">
        <header>
          <h2>Metronome</h2>
          <button popoverTarget="metronome" popoverTargetAction="hide">Close</button>
        </header>
        <div className="tempo">
          <button aria-label="Slower" onClick={() => setTempo(tempo - 1)} disabled={tempo <= TEMPO.min}>−</button>
          <label>
            <span>{tempo} beats per minute</span>
            <input type="range" min={TEMPO.min} max={TEMPO.max} value={tempo} onChange={(e) => setTempo(Number(e.target.value))} />
          </label>
          <button aria-label="Faster" onClick={() => setTempo(tempo + 1)} disabled={tempo >= TEMPO.max}>+</button>
        </div>
        <div className="options">
          <label>
            Beats per bar
            <select value={beatsPerBar} onChange={(e) => update({ beatsPerBar: Number(e.target.value) })}>
              {Array.from({ length: MAX_BEATS }, (_, i) => <option key={i}>{i + 1}</option>)}
            </select>
          </label>
          <label><input type="checkbox" checked={accent} onChange={(e) => update({ accent: e.target.checked })} />Accent beat 1</label>
          <label><input type="checkbox" checked={clickSound} onChange={(e) => update({ clickSound: e.target.checked })} />Click sound</label>
        </div>
        <footer>
          <p>If the clicks get in the way of your playing being heard, use headphones or turn the click sound off.</p>
          <button className="primary" onClick={() => update({ metronomeOn: !on })}>{on ? 'Stop' : 'Start'}</button>
        </footer>
      </div>
    </>
  )
}
