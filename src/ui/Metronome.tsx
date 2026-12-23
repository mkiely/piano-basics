import { useEffect, useRef, useState } from 'react'
import { startClock } from '../audio/clock.ts'
import { mic } from '../audio/mic.ts'
import { MAX_BEATS, TEMPO } from '../data.ts'
import { update, useData } from '../store.ts'

const setTempo = (tempo: number) => update({ tempo: Math.max(TEMPO.min, Math.min(TEMPO.max, tempo)) })

/** The metronome button, which shows the beat, and its panel. Uses the microphone's audio clock, so show it only while that is on. */
export function Metronome() {
  const data = useData()
  const { metronomeOn: on, tempo, beatsPerBar, accent, clickSound } = data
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

  const beat = count === null ? null : count % beatsPerBar
  return (
    <>
      <button className="beat" popoverTarget="metronome" aria-label={on ? 'Metronome, on' : 'Metronome'} title="Metronome">
        {beat === null ? <Icon /> : <span key={count} data-accent={accent && beat === 0}>{beat + 1}</span>}
      </button>
      <div id="metronome" className="metronome" popover="auto" role="dialog" aria-label="Metronome">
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

const Icon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 3h6l4 18H5zM6.5 15h11M12 15l6-9" />
  </svg>
)
