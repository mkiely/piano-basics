import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { startBeats } from '../audio/beats.ts'
import { loudness } from '../audio/detector.ts'
import { mic, simulated } from '../audio/mic.ts'
import { OnsetFinder } from '../audio/onset.ts'
import { countPractice } from '../count-practice.ts'
import { countInFor, placeInBar } from '../music/pace.ts'
import { describeJudged, FASTEST_TAPS, judge, makeRhythm, REACH, rhythmKinds, strikes, typicalDelay, type Judged, type RhythmKind } from '../music/tapping.ts'
import { pianoRange } from '../piano.ts'
import { ActiveTime } from '../practice-time.ts'
import { FLOORS, useData } from '../store.ts'
import { getDelay, saveDelay } from '../timing-delay.ts'
import { Card } from './Card.tsx'
import { Header } from './Header.tsx'
import { PlayIcon, SkipIcon, StopIcon } from './icons.tsx'
import { Keyboard } from './Keyboard.tsx'
import { LessonTop, Notices } from './LessonParts.tsx'
import { Meter, useMeter } from './Meter.tsx'
import { MetronomeFace } from './Metronome.tsx'
import { MicGate } from './MicGate.tsx'
import { TimeUp } from './ResultParts.tsx'
import { TapNotes } from './TapNotes.tsx'
import { TempoPanel } from './TempoPanel.tsx'
import { useMic } from './useMic.ts'
import { useSize } from './useSize.ts'
import { useAwake } from './useAwake.ts'

/** The rhythms to choose from. */
export function Rhythms({ onPick, onExit }: { onPick: (k: RhythmKind) => void; onExit: () => void }) {
  return (
    <main>
      <Header title="Rhythm" back="Home" onExit={onExit} />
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

interface Props { kind: RhythmKind; onTime: (ms: number) => void;
  /** The minutes that were set, if the practice timer has run out. */
  takeTimeUp: () => number | null; onExit: () => void }

/** A rhythm to tap on one key, on a page that stays still. */
export function Tap({ kind, onTime, takeTimeUp, onExit }: Props) {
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
  const [meter, showLevel] = useMeter()
  const [timeUp, setTimeUp] = useState<number | null>(null)
  const latest = useRef({ data, onTime, takeTimeUp })
  latest.current = { data, onTime, takeTimeUp }
  const on = task !== null && micState === 'on'

  const begin = useCallback((next: 'learn' | 'play') => {
    setLearned(null)
    setJudged(NOTHING)
    setTimeUp(null)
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
    /** When each tap would have been played to a device without any delay. */
    const taps: number[] = []
    let start: number | null = null
    let over = false

    const stopBeats = startBeats(() => period, (when, count) => {
      const at = count - countIn
      start ??= when - at * period
      if (at >= total) return undefined
      const inBar = placeInBar(at, bar)
      const { accent, clickSound } = latest.current.data
      // Without the click there would be nothing to measure the delay from.
      if (clickSound || learning) mic.click(when, accent && inBar === 0)
      return () => setBeat({ at, inBar })
    })

    const listening = setInterval(() => {
      if (over) return
      const time = mic.time
      mic.read(buffer)
      setSilent(mic.silent)
      showLevel(loudness(buffer))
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
    const stopCounting = countPractice(practice, {
      spend,
      end: () => {
        practice.stop(performance.now())
        spend()
      },
    })
    return () => {
      stopBeats()
      clearInterval(listening)
      stopCounting()
      setBeat(null)
    }
  }, [on, task, tempo, bars, kind, delay, showLevel])
  const needsTap = useAwake(on)

  const [box, { width, height }] = useSize()

  const total = useMemo(() => strikes(bars).length, [bars])
  const done = !on && judged.marks.length > 0
  // The time of the run is saved by then, because it ends before this starts.
  useEffect(() => { if (done) setTimeUp(latest.current.takeTimeUp()) }, [done])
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
    <main className="practice">
      <LessonTop title={kind.name} back="Rhythms" onExit={onExit} done={judged.marks.filter(Boolean).length} total={total} label="Rhythm progress" />
      <Notices on={on} silent={silent} needsTap={needsTap} />

      {!on && <TimeUp minutes={timeUp} />}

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
          <Meter bar={meter} />
        </>
      ) : <MicGate state={micState} onStart={startMic} />}
    </main>
  )
}
