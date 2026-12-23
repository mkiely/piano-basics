import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Detector } from '../audio/detector.ts'
import { mic, simulated } from '../audio/mic.ts'
import { describe, type Clef, type Exercise, type Step } from '../music/lessons.ts'
import { fromMidi, fullName, pitchName, position, type Note } from '../music/theory.ts'
import { FLOORS, useData } from '../store.ts'
import { Keyboard } from './Keyboard.tsx'
import { leadIn, Staff, type Mark } from './Staff.tsx'
import { isMicError, MIC_HELP, silentHelp, useMic } from './useMic.ts'

export interface Outcome { step: Step; clean: boolean }
interface Props { title: string; clef: Clef; exercise: Exercise; onDone: (results: Outcome[]) => void; onExit: () => void }

const NONE: number[] = []

export function Practice({ title, clef, exercise, onDone, onExit }: Props) {
  const { steps, key } = exercise
  const data = useData()
  const [micState, startMic] = useMic()
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [present, setPresent] = useState(NONE)
  const [wrong, setWrong] = useState<Note | null>(null)
  const [mistakes, setMistakes] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [sounding, setSounding] = useState(false)
  const [silent, setSilent] = useState(false)
  const [page, setPage] = useState(0)
  const meter = useRef<HTMLSpanElement>(null)
  const done = useRef(onDone)
  done.current = onDone

  const step = steps[index] as Step | undefined
  const listening = micState === 'on' && !sounding && !!step

  const advance = useCallback((clean: boolean) => {
    setResults((r) => [...r, clean])
    setIndex((i) => i + 1)
    setPresent(NONE)
    setWrong(null)
    setMistakes(0)
    setRevealed(false)
  }, [])

  const clean = mistakes === 0 && !revealed
  const cleanRef = useRef(clean)
  cleanRef.current = clean

  const detector = useMemo(
    () => (micState === 'on' ? new Detector(mic.sampleRate, { tuningCents: data.tuningCents, floor: FLOORS[data.sensitivity] }) : null),
    [micState, data.tuningCents, data.sensitivity],
  )

  useEffect(() => {
    if (!listening || !detector) return
    const current = steps[index]
    detector.setTarget(current.notes.map((n) => n.midi), index ? steps[index - 1].notes.map((n) => n.midi) : [])
    const buffer = new Float32Array(detector.size)
    const flats = key === 'F' || current.notes.some((n) => n.alter < 0)
    let last = ''
    const timer = setInterval(() => {
      mic.read(buffer)
      setSilent(mic.silent)
      const r = detector.process(buffer, performance.now())
      if (meter.current) meter.current.style.transform = `scaleX(${meterLevel(r.level)})`
      if (r.correct) {
        clearInterval(timer)
        advance(cleanRef.current)
        return
      }
      if (r.wrong !== null) {
        setWrong(fromMidi(r.wrong, flats))
        setMistakes((m) => m + 1)
      }
      if (current.notes.length > 1 && r.present.join() !== last) {
        last = r.present.join()
        setPresent(r.present)
      }
    }, 33)
    return () => clearInterval(timer)
  }, [listening, detector, index, steps, key, advance])

  useEffect(() => {
    if (index < steps.length) return
    const t = setTimeout(() => done.current(steps.map((s, i) => ({ step: s, clean: results[i] }))), 700)
    return () => clearTimeout(t)
  }, [index, steps, results])

  useEffect(() => {
    if (micState !== 'on' || !('wakeLock' in navigator)) return
    const lock = navigator.wakeLock.request('screen').catch(() => null)
    return () => void lock.then((l) => l?.release())
  }, [micState])

  // Lines of music. Let the last green note show before turning the page.
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  const scale = width > 620 ? 1.5 : 1.15
  const perPage = Math.max(2, Math.min(8, Math.floor((width / scale - leadIn(key) - 28) / (steps[0].notes.length > 1 ? 58 : 54))))
  const wantedPage = Math.min(Math.floor(index / perPage), Math.floor((steps.length - 1) / perPage))
  useEffect(() => {
    const t = setTimeout(() => setPage(wantedPage), 350)
    return () => clearTimeout(t)
  }, [wantedPage])

  const start = page * perPage
  const visible = useMemo(() => {
    const slice: Step[] = steps.slice(start, start + perPage)
    // Keep columns the same width on a short last line.
    while (slice.length < perPage) slice.push({ notes: [] })
    return slice
  }, [steps, start, perPage])
  const marks = useMemo(
    () => visible.map((_, i): Mark => {
      const at = start + i
      return at < index ? (results[at] ? 'clean' : 'missed') : at === index ? 'current' : 'todo'
    }),
    [visible, start, index, results],
  )

  const hinting = revealed || mistakes >= 3
  const all = useMemo(() => steps.flatMap((s) => s.notes.map((n) => n.midi)), [steps])

  const hear = () => {
    if (!step) return
    // Stop listening while the speaker plays, or the app would hear itself.
    setSounding(true)
    mic.sound(step.notes.map((n) => n.midi))
    setTimeout(() => setSounding(false), 1400)
  }

  return (
    <main className="practice">
      <header className="bar">
        <button className="quiet" onClick={onExit}>← Lessons</button>
        <h1>{title}</h1>
        <span className="count">{Math.min(index + 1, steps.length)} / {steps.length}</span>
      </header>
      <progress value={index} max={steps.length} aria-label="Lesson progress" />

      <div className="sheet" ref={box}>
        {width > 0 && (
          <Staff clef={clef} music={key} steps={visible} marks={marks} present={present} wrong={wrong}
            names={data.showNames} labels scale={scale} label={`Music staff, item ${Math.min(index + 1, steps.length)} of ${steps.length}`} />
        )}
      </div>

      {simulated && <p className="notice">Simulator: the microphone is not used. Click the keys below to play. <a href={`./${location.hash}`}>Use the microphone instead</a></p>}
      {micState === 'on' ? (
        <>
          {silent && <p className="notice" role="alert">{silentHelp()}</p>}
          <p className="feedback" role="status" data-tone={wrong ? 'bad' : undefined}>
            {!step ? 'Done' : sounding ? 'Listen…' : message(step, wrong, present, hinting)}
          </p>
          {(hinting || simulated) && step && (
            <Keyboard low={Math.min(...all)} high={Math.max(...all)}
              show={hinting ? step.notes.map((n) => n.midi) : NONE}
              onPlay={simulated ? (m) => mic.sound([m], 2.5) : undefined} />
          )}
          <div className="actions">
            <button onClick={() => setRevealed(true)} disabled={hinting || !step}>Show the {step && step.notes.length > 1 ? 'keys' : 'key'}</button>
            <button onClick={hear} disabled={sounding || !step}>Hear it</button>
            <button onClick={() => advance(false)} disabled={sounding || !step}>Skip</button>
          </div>
          <div className="meter" title="Microphone level"><span ref={meter} /></div>
        </>
      ) : (
        <div className="mic-gate">
          <p>{isMicError(micState)
            ? MIC_HELP[micState]
            : 'Piano Basics listens to your piano and moves on when you play the right notes. Sound is checked on this device and never recorded or sent.'}</p>
          <button className="primary" onClick={startMic} disabled={micState === 'starting'}>
            {micState === 'starting' ? 'Waiting for permission…' : isMicError(micState) ? 'Try again' : simulated ? 'Start simulator' : 'Turn on microphone'}
          </button>
        </div>
      )}
    </main>
  )
}

export const meterLevel = (rms: number) => Math.max(0, Math.min(1, 1 + Math.log10(rms + 1e-6) / 3.2))

function message(step: Step, wrong: Note | null, present: number[], hinting: boolean): string {
  const { notes } = step
  if (hinting) return `Play ${notes.map(fullName).join(', ')}`
  if (notes.length > 1) {
    if (wrong) return `Heard ${fullName(wrong)}, which isn't one of these notes. Lift and try again.`
    if (present.length) return `${present.length} of ${notes.length} heard. Hold them and add the rest.`
    return step.label && notes.length > 2 ? `Play ${describe(step)}, all ${notes.length} notes together` : 'Play both notes together'
  }
  if (!wrong) return 'Play the highlighted note'
  const away = position(notes[0]) - position(wrong)
  const way = away > 0 ? 'higher' : 'lower'
  const count = Math.abs(away)
  if (away === 0) return `That was ${fullName(wrong)}. Check the sharps and flats.`
  if (pitchName(notes[0]) === pitchName(wrong)) return `That was ${fullName(wrong)}: right letter, but it should be ${count === 7 ? 'an octave' : `${count / 7} octaves`} ${way}.`
  return `That was ${fullName(wrong)}. Go ${count} ${count === 1 ? 'step' : 'steps'} ${way}.`
}
