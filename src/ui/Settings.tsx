import { useEffect, useState } from 'react'
import { Detector } from '../audio/detector.ts'
import { mic } from '../audio/mic.ts'
import { fromMidi, fullName } from '../music/theory.ts'
import { lowestKeys, pianoRange, SIZES } from '../piano.ts'
import { THEMES, type Theme } from '../data.ts'
import { clearProgress, FLOORS, savingPaused, update, useData, useProfiles } from '../store.ts'
import { BackupControls } from './BackupControls.tsx'
import { Buttons } from './Choice.tsx'
import { Header } from './Header.tsx'
import { Meter, useMeter } from './Meter.tsx'
import { Profiles } from './Profiles.tsx'
import { ReferencePicker } from './ReferencePicker.tsx'
import { isMicError, MIC_HELP, safariTip, silentHelp, useMic } from './useMic.ts'

export function Settings({ onExit }: { onExit: () => void }) {
  const data = useData()
  const { profiles, current } = useProfiles()
  const whose = profiles.length > 1 ? ` for ${profiles.find((p) => p.id === current)!.name}` : ''
  const [state, start] = useMic()
  const [heard, setHeard] = useState<number | null>(null)
  const [silent, setSilent] = useState(false)
  const [tuning, setTuning] = useState(false)
  const [meter, showLevel] = useMeter()
  const piano = pianoRange(data)
  const starts = lowestKeys(data.keys)

  useEffect(() => {
    if (state !== 'on') return
    const detector = new Detector(mic.sampleRate, { tuningCents: data.tuningCents, floor: FLOORS[data.sensitivity] })
    const buffer = new Float32Array(detector.size)
    let candidate: number | null = null
    let repeats = 0
    const readings: number[] = []
    const timer = setInterval(() => {
      mic.read(buffer)
      setSilent(mic.silent)
      const { level, midi } = detector.listen(buffer)
      showLevel(level)
      repeats = midi === candidate ? repeats + 1 : 0
      candidate = midi
      if (repeats === 2 && midi !== null) setHeard(midi)
      if (tuning) {
        const cents = detector.measureA4(buffer)
        if (cents === null) readings.length = 0
        else if (readings.push(cents) >= 15) {
          update({ tuningCents: readings.sort((a, b) => a - b)[7] })
          setTuning(false)
        }
      }
    }, 40)
    return () => clearInterval(timer)
  }, [state, tuning, data.tuningCents, data.sensitivity, showLevel])

  return (
    <main className="settings">
      <Header title="Settings" back="Home" onExit={onExit} />
      {savingPaused() && <p className="notice" role="alert">Your saved data comes from a newer version of Piano Basics. Close and reopen the app to update it. Until then, changes and scores aren't saved.</p>}

      <section>
        <h2>Microphone</h2>
        {state === 'on' ? (
          <>
            <p className="heard" role="status">{heard === null ? 'Play any single note' : `Heard ${fullName(fromMidi(heard))}`}</p>
            <Meter bar={meter} />
            {mic.device && <p>Listening to {mic.device}</p>}
            {silent && <p className="notice" role="alert">{silentHelp()}</p>}
          </>
        ) : (
          <>
            <p>{isMicError(state) ? MIC_HELP[state] : 'Check that your piano is being heard clearly.'}</p>
            <button className="primary" onClick={start} disabled={state === 'starting'}>Test microphone</button>
          </>
        )}
        {safariTip && <p className="tip">{safariTip}</p>}
        <div className="row wrap">
          <span>Sensitivity<small>Raise it if quiet notes are missed. Lower it if the room is noisy.</small></span>
          <Buttons label="Sensitivity" value={data.sensitivity} options={[['low', 'Low'], ['normal', 'Normal'], ['high', 'High']]} onChange={(sensitivity) => update({ sensitivity })} />
        </div>
        <div className="row">
          <span>Piano tuning<small>{tuning ? 'Play and hold the A above middle C…' : tuningText(data.tuningCents)}</small></span>
          <span className="pair">
            {data.tuningCents !== 0 && <button onClick={() => update({ tuningCents: 0 })}>Reset</button>}
            <button onClick={() => setTuning(!tuning)} disabled={state !== 'on'}>{tuning ? 'Cancel' : 'Match my piano'}</button>
          </span>
        </div>
      </section>

      <section>
        <h2>Piano size</h2>
        <div className="row wrap">
          <span>Number of keys<small>Lessons only ask for notes you have.</small></span>
          <Buttons label="Number of keys" value={data.keys} options={Object.keys(SIZES).map((n) => [Number(n), n])} onChange={(keys) => update({ keys, lowest: SIZES[keys] })} />
        </div>
        {starts.length > 1 && (
          <label className="row">
            <span>Lowest key<small>Test the microphone above, then play your lowest key to see its name. Octave buttons change it.</small></span>
            <select value={piano.low} onChange={(e) => update({ lowest: Number(e.target.value) })}>
              {starts.map((m) => <option key={m} value={m}>{fullName(fromMidi(m))} (up to {fullName(fromMidi(m + data.keys - 1))})</option>)}
            </select>
          </label>
        )}
      </section>

      <section>
        <h2>Appearance</h2>
        <div className="row wrap">
          <span>Theme<small>Match device follows its light or dark setting.</small></span>
          <Buttons label="Theme" value={data.theme} options={Object.entries(THEMES) as [Theme, string][]} onChange={(theme) => update({ theme })} />
        </div>
      </section>

      <section>
        <h2>Lessons</h2>
        <div className="row wrap">
          <span>Notes per lesson<small>Chord lessons use a little over half as many.</small></span>
          <Buttons label="Notes per lesson" value={data.length} options={[10, 20, 40].map((n) => [n, String(n)])} onChange={(length) => update({ length })} />
        </div>
        <label className="row">
          <span>Show note names<small>Prints the letter above each note.</small></span>
          <input type="checkbox" checked={data.showNames} onChange={(e) => update({ showNames: e.target.checked })} />
        </label>
        <label className="row">
          <span>Spell out chords and keys<small>Writes C minor instead of Cm above a chord, and names the key above the clef. Tests don't name the key.</small></span>
          <input type="checkbox" checked={data.spellOut} onChange={(e) => update({ spellOut: e.target.checked })} />
        </label>
        <label className="row">
          <span>Show reference notes<small>Labels a few lines and spaces on the staff, so you can count steps to the other notes.</small></span>
          <input type="checkbox" checked={data.showReferences} onChange={(e) => update({ showReferences: e.target.checked })} />
        </label>
        {data.showReferences && <ReferencePicker />}
        <label className="row">
          <span>Mark repeated mistakes<small>Puts a small ▲ under notes you often miss. It doesn't give the answer.</small></span>
          <input type="checkbox" checked={data.markRepeats} onChange={(e) => update({ markRepeats: e.target.checked })} />
        </label>
        <div className="row">
          <span>Progress<small>Saved only on this device.</small></span>
          <button disabled={savingPaused()} onClick={() => confirm(`Clear all scores and practice history${whose} on this device?`) && clearProgress()}>Clear progress</button>
        </div>
      </section>

      <Profiles />
      <BackupControls />
    </main>
  )
}

const tuningText = (c: number) =>
  c === 0 ? 'Standard, A = 440 Hz. Turn on the microphone to match an older piano.' : `${Math.abs(c)} cents ${c < 0 ? 'flat' : 'sharp'} of standard`
