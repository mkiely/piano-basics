import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { startClock } from '../audio/clock.ts'
import { mic, simulated } from '../audio/mic.ts'
import { OnsetFinder } from '../audio/onset.ts'
import { countInFor, placeInBar } from '../music/pace.ts'
import { describeJudged, FASTEST_TAPS, judge, makeRhythm, REACH, rhythmKinds, strikes, typicalDelay, type Judged, type RhythmKind } from '../music/tapping.ts'
import { pianoRange } from '../piano.ts'
import { ActiveTime } from '../practice-time.ts'
import { FLOORS, useData } from '../store.ts'
import { setLive } from '../timer.ts'
import { getDelay, saveDelay } from '../timing-delay.ts'
import { keepAwake } from '../wake.ts'
import { Card } from './Card.tsx'
import { PlayIcon, SkipIcon, StopIcon } from './icons.tsx'
import { Keyboard } from './Keyboard.tsx'
import { MetronomeFace } from './Metronome.tsx'
import { MicGate } from './MicGate.tsx'
import { meterLevel } from './Practice.tsx'
import { TapNotes } from './TapNotes.tsx'
import { TempoPanel } from './TempoPanel.tsx'
import { Timer } from './Timer.tsx'
import { silentHelp, useMic } from './useMic.ts'

/** The rhythms to choose from. */
export function Rhythms({ onPick, onExit }: { onPick: (k: RhythmKind) => void; onExit: () => void }) {
  return (
    <main>
      <header className="bar">
        <button className="quiet" onClick={onExit}>← Home</button>
        <h1>Rhythm</h1>
        <span className="end"><Timer /></span>
      </header>
      <p className="lead">Read a rhythm and tap it on any one key. The app listens for when each note starts, not which note it is or how long you hold it.</p>
      <p className="lead tip">This is an early version, so scores aren't saved yet.</p>
      <ul className="list">
        {rhythmKinds.map((k) => <Card key={k.id} name={k.name} onPick={() => onPick(k)}><span>{k.blurb}</span></Card>)}
      </ul>
    </main>
  )
}

/** Learning the device's delay: beats a second apart, so that a late sound can't be mistaken for an early one. */
const LEARN = { tempo: 60, beats: 8, bar: 4 }
/** Seconds after a tap by which it has surely been found. */
const SURE = 0.15
const NOTHING: Judged = { marks: [], extra: 0 }

interface Props { kind: RhythmKind; onTime: (ms: number) => void; onExit: () => void }

/** A rhythm to tap on one key, on a page that stays still. */
export function Tap({ kind, onTime, onExit }: Props) {
  const data = useData()
  const tempo = Math.min(data.tempo, FASTEST_TAPS)
  const [micState, startMic] = useMic()
  const [bars, setBars] = useState(() => makeRhythm(kind, Math.random))
  const [task, setTask] = useState<'learn' | 'play' | null>(null)
  const [delay, setDelay] = useState(getDelay)
  const [judged, setJudged] = useState(NOTHING)
  /** Why the last try to learn the delay failed, or that it worked. */
  const [learned, setLearned] = useState<boolean | null>(null)
  const [beat, setBeat] = useState<{ at: number; inBar: number } | null>(null)
  const [silent, setSilent] = useState(false)
  const [needsTap, setNeedsTap] = useState(false)
  const meter = useRef<HTMLSpanElement>(null)
  const latest = useRef({ data, onTime })
  latest.current = { data, onTime }
  const on = task !== null && micState === 'on'

  const begin = useCallback((next: 'learn' | 'play') => {
    setLearned(null)
    setJudged(NOTHING)
    setTask(next)
  }, [])
  // Marks from a run that was stopped would look like a result.
  const stop = useCallback(() => {
    setJudged(NOTHING)
    setTask(null)
  }, [])
  // The mic was lost or the page was hidden, so there is nothing to keep time with.
  useEffect(() => { if (task && micState !== 'on') stop() }, [task, micState, stop])

  useEffect(() => {
    if (!on) return
    const learning = task === 'learn'
    const { sensitivity } = latest.current.data
    const period = 60 / (learning ? LEARN.tempo : tempo)
    const bar = learning ? LEARN.bar : kind.beatsPerBar
    const total = learning ? LEARN.beats : bars.length * bar
    const countIn = countInFor(bar)
    const struck = learning ? Array.from({ length: total }, (_, i) => i) : strikes(bars)
    const finder = new OnsetFinder(mic.sampleRate, FLOORS[sensitivity])
    const buffer = new Float32Array(finder.size)
    const timers = new Set<ReturnType<typeof setTimeout>>()
    /** When each tap would have been played to a device without any delay. */
    const taps: number[] = []
    let start: number | null = null
    let over = false

    const stopClock = startClock(() => mic.time, () => period, (when, count) => {
      const at = count - countIn
      start ??= when - at * period
      if (at >= total) return
      const inBar = placeInBar(at, bar)
      const { accent, clickSound } = latest.current.data
      // Without the click there would be nothing to measure the delay from.
      if (clickSound || learning) mic.click(when, accent && inBar === 0)
      const timer = setTimeout(() => {
        timers.delete(timer)
        setBeat({ at, inBar })
      }, Math.max(0, when + mic.delay - mic.time) * 1000)
      timers.add(timer)
    })

    const listening = setInterval(() => {
      if (over) return
      const time = mic.time
      mic.read(buffer)
      setSilent(mic.silent)
      let sum = 0
      for (let i = buffer.length - 2048; i < buffer.length; i++) sum += buffer[i] ** 2
      if (meter.current) meter.current.style.transform = `scaleX(${meterLevel(Math.sqrt(sum / 2048))})`
      const behind = mic.delay + (learning ? 0 : delay ?? 0)
      taps.push(...finder.process(buffer, time).map((t) => t - behind))
      if (start === null) return
      const from = start
      const now = time - behind - SURE
      const due = struck.map((at) => from + at * period)
      if (learning) {
        if (now < from + total * period) return
        const found = typicalDelay(due, taps)
        if (found !== null) {
          saveDelay(found)
          setDelay(found)
        }
        setLearned(found !== null)
      } else {
        const next = judge(due, taps, now)
        setJudged((was) => (was.extra === next.extra && was.marks.join() === next.marks.join() ? was : next))
        if (now < Math.max(from + total * period, due.at(-1)! + REACH)) return
      }
      over = true
      setTask(null)
    }, 33)

    const practice = new ActiveTime()
    const spend = () => latest.current.onTime(practice.take())
    const end = () => {
      practice.stop(performance.now())
      spend()
    }
    // Straight away, because a phone may stop the page before React gets to it.
    const hide = () => { if (document.hidden) end() }
    practice.run(performance.now())
    setLive({
      pending: () => practice.pending(performance.now()),
      running: () => practice.running,
      flush: () => {
        if (practice.running) practice.active(performance.now())
        spend()
      },
    })
    document.addEventListener('visibilitychange', hide)
    return () => {
      stopClock()
      clearInterval(listening)
      timers.forEach(clearTimeout)
      document.removeEventListener('visibilitychange', hide)
      end()
      setLive(null)
      setBeat(null)
    }
  }, [on, task, tempo, bars, kind, delay])
  useEffect(() => (on ? keepAwake(setNeedsTap) : undefined), [on])

  const box = useRef<HTMLDivElement>(null)
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setSize({ width: Math.floor(e.contentRect.width), height: Math.floor(e.contentRect.height) }))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const total = useMemo(() => strikes(bars).length, [bars])
  const done = !on && judged.marks.length > 0
  const face = on && beat ? { count: beat.at, inBar: beat.inBar, accent: data.accent && beat.inBar === 0 } : null
  const message = !on
    ? done ? describeJudged(judged)
      : learned === false ? 'That didn’t give enough even taps to learn from. Try again, one tap on each click.'
      : delay === null ? 'First, tap any key along with 8 clicks, so the app can learn this device’s delay.'
      : learned ? 'Learned. Now press play, and tap the rhythm after the count-in.'
      : 'Press play. After the count-in, tap the rhythm on any one key.'
    : beat === null ? 'Ready'
    : beat.at < 0 ? <span className="count-in">{beat.inBar + 1}</span>
    : task === 'learn' ? `Tap on every click: ${beat.at + 1} of ${LEARN.beats}`
    : `Beat ${beat.inBar + 1}`

  return (
    <main className="practice tapping">
      <header className="bar">
        <button className="quiet" onClick={onExit} aria-label="Rhythms" title="Rhythms">←</button>
        <h1>{kind.name}</h1>
        <span className="end"><Timer /></span>
      </header>
      <progress value={judged.marks.filter(Boolean).length} max={total} aria-label="Rhythm progress" />

      {simulated && <p className="notice">Simulator: the microphone is not used. Click the keys to play. <a href={`./${location.hash}`}>Use the microphone instead</a></p>}
      {on && silent && <p className="notice" role="alert">{silentHelp()}</p>}
      {on && !silent && !simulated && needsTap && <p className="notice" role="status">Tap anywhere to keep the screen on while you play.</p>}

      <div className="sheet" ref={box}>
        {width > 0 && height > 0 && <TapNotes bars={bars} beatsPerBar={kind.beatsPerBar} marks={judged.marks} width={width} height={height} />}
      </div>

      {simulated && micState === 'on' && (
        <div className="keys">
          <Keyboard piano={pianoRange(data)} low={60} high={71} minOctaves={1} show={[]} onPlay={(m) => mic.sound([m], 1.2)} />
        </div>
      )}

      {micState === 'on' ? (
        <>
          <p className="feedback" role="status">{message}</p>
          <div className="actions">
            {on ? <button className="tool brief" aria-label="Stop" title="Stop" onClick={stop}><StopIcon /></button>
              : <button className={done ? 'tool brief' : 'tool brief primary'} aria-label={delay === null ? 'Learn the delay' : 'Play'} title={delay === null ? 'Learn the delay' : 'Play'}
                  onClick={() => begin(delay === null ? 'learn' : 'play')}><PlayIcon /></button>}
            <button className={done ? 'tool brief primary' : 'tool brief'} aria-label="New rhythm" title="New rhythm" disabled={on}
              onClick={() => { setBars(makeRhythm(kind, Math.random)); setJudged(NOTHING); setLearned(null) }}><SkipIcon /></button>
            <button className="tool brief" popoverTarget="tap-tempo" aria-label={`Tempo, ${tempo} beats per minute`} title="Tempo and click">
              {face ? <MetronomeFace beat={face} /> : <b>{tempo}</b>}</button>
            <TempoPanel id="tap-tempo" title="Tempo" max={FASTEST_TAPS} fixedBar onOpen={() => { if (on) stop() }}>
              {delay !== null && <button popoverTarget="tap-tempo" popoverTargetAction="hide" title="Do this after changing speakers or headphones" onClick={() => begin('learn')}>Learn the delay again</button>}
            </TempoPanel>
          </div>
          <div className="meter" title="Microphone level"><span ref={meter} /></div>
        </>
      ) : <MicGate state={micState} onStart={startMic} />}
    </main>
  )
}
