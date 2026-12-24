import { useEffect, useRef, useState } from 'react'
import { startClock } from '../audio/clock.ts'
import { mic } from '../audio/mic.ts'
import { update, useData } from '../store.ts'
import { MetronomeIcon } from './icons.tsx'
import { TempoPanel } from './TempoPanel.tsx'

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
  const { metronomeOn: on } = useData()
  return (
    <>
      <button className="tool brief" popoverTarget="metronome" aria-label={on ? 'Metronome, on' : 'Metronome'} title="Metronome">
        {beat ? <MetronomeFace beat={beat} /> : <MetronomeIcon />}<span>Metronome</span>
      </button>
      <TempoPanel id="metronome" title="Metronome">
        <button className="primary" onClick={() => update({ metronomeOn: !on })}>{on ? 'Stop' : 'Start'}</button>
      </TempoPanel>
    </>
  )
}
