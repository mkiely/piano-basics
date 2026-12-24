import type { ReactNode } from 'react'
import { MAX_BEATS, TEMPO } from '../data.ts'
import { update, useData } from '../store.ts'

interface Props { id: string; title: string; max?: number; /** The music decides the beats in a bar. */ fixedBar?: boolean; onOpen?: () => void; /** The buttons at the bottom. */ children?: ReactNode }

/** The tempo and the click, for the metronome and for music that scrolls. */
export function TempoPanel({ id, title, max = TEMPO.max, fixedBar, onOpen, children }: Props) {
  const { tempo: saved, beatsPerBar, accent, clickSound } = useData()
  const tempo = Math.min(saved, max)
  const setTempo = (next: number) => update({ tempo: Math.max(TEMPO.min, Math.min(max, next)) })
  return (
    <div id={id} className="panel" popover="auto" role="dialog" aria-label={title} onToggle={(e) => { if (e.newState === 'open') onOpen?.() }}>
      <header>
        <h2>{title}</h2>
        <button popoverTarget={id} popoverTargetAction="hide">Close</button>
      </header>
      <div className="tempo">
        <button aria-label="Slower" onClick={() => setTempo(tempo - 1)} disabled={tempo <= TEMPO.min}>−</button>
        <label>
          <span>{tempo} beats per minute</span>
          <input type="range" min={TEMPO.min} max={max} value={tempo} onChange={(e) => setTempo(Number(e.target.value))} />
        </label>
        <button aria-label="Faster" onClick={() => setTempo(tempo + 1)} disabled={tempo >= max}>+</button>
      </div>
      <div className="options">
        {!fixedBar && (
          <label>
            Beats per bar
            <select value={beatsPerBar} onChange={(e) => update({ beatsPerBar: Number(e.target.value) })}>
              {Array.from({ length: MAX_BEATS }, (_, i) => <option key={i}>{i + 1}</option>)}
            </select>
          </label>
        )}
        <label><input type="checkbox" checked={accent} onChange={(e) => update({ accent: e.target.checked })} />Accent beat 1</label>
        <label><input type="checkbox" checked={clickSound} onChange={(e) => update({ clickSound: e.target.checked })} />Click sound</label>
      </div>
      <footer>
        <p>If the clicks get in the way of your playing being heard, use headphones or turn the click sound off.</p>
        {children}
      </footer>
    </div>
  )
}
