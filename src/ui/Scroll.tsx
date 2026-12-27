import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { startBeats } from '../audio/beats.ts'
import { LOOK_MS, loudness } from '../audio/detector.ts'
import { Follower } from '../audio/follow.ts'
import { mic } from '../audio/mic.ts'
import { countPractice } from '../count-practice.ts'
import type { Clef, Exercise } from '../music/lessons.ts'
import { countInFor, fastest, onlyChords, placeInBar, stepAt, timing } from '../music/pace.ts'
import { allReferences } from '../music/references.ts'
import { ActiveTime } from '../practice-time.ts'
import { FLOORS, update, useData } from '../store.ts'
import { KeysIcon, PauseIcon, PlayIcon, RestartIcon } from './icons.tsx'
import { LessonKeys, LessonTop, Notices } from './LessonParts.tsx'
import { Meter, useMeter } from './Meter.tsx'
import { MetronomeFace } from './Metronome.tsx'
import { MicGate } from './MicGate.tsx'
import { ReferencesButton } from './ReferencesButton.tsx'
import { BEFORE, ScrollNotes } from './ScrollNotes.tsx'
import { leadIn, REFERENCE_WIDTH, Staff, TIME_WIDTH } from './Staff.tsx'
import { needsSecondLine, SECOND_LINE, staffLayout } from './staff-layout.ts'
import { TempoPanel } from './TempoPanel.tsx'
import { useMic } from './useMic.ts'
import { useSize } from './useSize.ts'
import { useAwake } from './useAwake.ts'

interface Props {
  title: string
  clef: Clef
  exercise: Exercise
  /** The lesson is in the exercise's key, so it can be named. */
  inKey?: boolean
  /** Called often, with the practice time since the last call. */
  onTime: (ms: number) => void
  /** Whether each step was heard. */
  onDone: (heard: boolean[]) => void
  onExit: () => void
}

const NONE: never[] = []
/** Staff units from one step to the next, at least. Eighth notes only have to clear an accidental and a bar line. */
const GAP = { note: 56, wide: 74, eighth: 46 }
/** Staff units from the clef and signature to the line where notes are due. Played notes stay in view for this long. */
const BEHIND = 74
/** Height of the names above the staff, which the line stays clear of. */
const NAMES = 18
/** Quarter notes in view ahead of the line, at least. */
const AHEAD = 4.5
const LARGEST = 3.2

/** Where the music is: `beat` falls at `time`, in seconds on the audio clock. */
interface Origin { time: number; beat: number; period: number }
const beatAt = (o: Origin, time: number) => o.beat + (time - o.time) / o.period

/** A lesson that keeps going at a set tempo, whether or not the notes are played. Each note is due when its middle crosses the line. */
export function Scroll({ title, clef, exercise, inKey = false, onTime, onDone, onExit }: Props) {
  const { steps, key } = exercise
  const data = useData()
  const { beatsPerBar, rhythm } = data
  const most = fastest(rhythm, steps)
  const tempo = Math.min(data.tempo, most)
  const time = useMemo(() => timing(steps, rhythm, beatsPerBar, Math.random), [steps, rhythm, beatsPerBar])
  const [micState, startMic] = useMic()
  const [playing, setPlaying] = useState(false)
  const [marks, setMarks] = useState<(boolean | undefined)[]>([])
  /** The step at the line, or next to reach it. */
  const [index, setIndex] = useState(0)
  /** The latest beat, counted from the first note, and whether it only leads in to the music. */
  const [beat, setBeat] = useState<{ at: number; countIn: boolean } | null>(null)
  const [silent, setSilent] = useState(false)
  const strip = useRef<HTMLDivElement>(null)
  const [meter, showLevel] = useMeter()
  const latest = useRef({ data, onTime, onDone })
  latest.current = { data, onTime, onDone }

  const last = steps.length - 1
  const follower = useMemo(
    () => (micState === 'on' ? new Follower(mic.sampleRate, { tuningCents: data.tuningCents, floor: FLOORS[data.sensitivity] }) : null),
    [micState, data.tuningCents, data.sensitivity],
  )
  const results = useRef<(boolean | undefined)[]>([])
  /** The first step that hasn't been heard or missed. A pause goes back to it. */
  const from = marks.length
  const resume = useRef(0)
  resume.current = from
  const on = playing && !!follower && from <= last

  // The mic was lost or the page was hidden, so there is nothing to keep time with.
  useEffect(() => { if (micState !== 'on') setPlaying(false) }, [micState])

  /** What the music is drawn at, in beats. Kept while paused. */
  const shown = useRef(0)
  const place = useRef(() => {})

  useEffect(() => {
    if (!on || !follower) return
    const first = resume.current
    const period = 60 / tempo
    /** The beat that the first step falls on, or in. */
    const begin = Math.floor(time.at[first])
    const start = begin - countInFor(beatsPerBar)
    const practice = new ActiveTime()
    const spend = () => latest.current.onTime(practice.take())
    let origin: Origin | null = null

    results.current = results.current.slice(0, first)
    follower.reset(first)
    const stopBeats = startBeats(() => period, (when, count) => {
      const at = start + count
      origin ??= { time: when, beat: at, period }
      if (at >= time.total) return undefined
      const { accent, clickSound } = latest.current.data
      if (clickSound) mic.click(when, accent && placeInBar(at, beatsPerBar) === 0)
      return () => setBeat({ at, countIn: at < begin })
    })
    /** The moment the player is hearing now, which speakers put a little behind the audio clock. */
    const heardNow = () => mic.time - mic.delay

    const buffer = new Float32Array(follower.size)
    const due = (i: number) => ({
      notes: steps[i].notes.map((n) => n.midi),
      hold: steps[i].hold?.map((n) => n.midi),
      at: origin!.time + (time.at[i] - origin!.beat) * period,
    })
    const listening = setInterval(() => {
      if (!origin) return
      mic.read(buffer)
      setSilent(mic.silent)
      showLevel(loudness(buffer))
      const now = heardNow()
      const { heard, missed } = follower.process(buffer, now, steps.length, due)
      for (const i of heard) results.current[i] = true
      for (const i of missed) results.current[i] = false
      if (heard.length) practice.active(performance.now())
      if (heard.length || missed.length) {
        // A step can be heard before an earlier one is given up on, so show only an unbroken run.
        const gap = Array.from(results.current).indexOf(undefined)
        setMarks(results.current.slice(0, gap < 0 ? undefined : gap))
      }
      setIndex(Math.max(first, stepAt(time.at, beatAt(origin, now))))
      if (practice.idle(performance.now()) !== null) setPlaying(false)
    }, LOOK_MS)

    let frame = 0
    let before = performance.now()
    let settled = false
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      const passed = (now - before) / 1000
      before = now
      if (!origin) return
      const real = beatAt(origin, heardNow())
      // The audio clock moves in small jumps on some devices, so follow the screen's and lean towards it.
      const smooth = shown.current + passed / period
      shown.current = !settled || Math.abs(real - smooth) > 0.25 ? real : smooth + (real - smooth) * 0.1
      settled = true
      place.current()
    }
    frame = requestAnimationFrame(draw)

    const stopCounting = countPractice(practice, {
      spend, active: () => practice.active(performance.now()),
      end: () => {
        practice.stop(performance.now())
        spend()
      },
    })
    return () => {
      stopBeats()
      clearInterval(listening)
      cancelAnimationFrame(frame)
      stopCounting()
      setBeat(null)
    }
  }, [on, follower, steps, time, tempo, beatsPerBar, showLevel])

  const finished = from > last
  useEffect(() => {
    if (!finished) return
    const t = setTimeout(() => latest.current.onDone(results.current.map(Boolean)), 700)
    return () => clearTimeout(t)
  }, [finished])
  const needsTap = useAwake(on)

  // ---- Drawing
  const [box, { width, height }] = useSize()
  const hasText = data.showNames || steps.some((s) => s.label)
  const references = data.showReferences ? data.references : undefined
  const labels = useMemo(() => (references ? allReferences(clef, key, references) : []), [clef, key, references])
  const nameKey = data.spellOut && inKey
  const second = data.spellOut && !data.showNames && needsSecondLine(steps)
  const layout = useMemo(() => staffLayout(clef, steps, hasText, labels, { key: nameKey, second }), [clef, steps, hasText, labels, nameKey, second])
  const gap = steps.some((s) => s.notes.length > 1) || data.showNames ? GAP.wide : GAP.note
  // The same for every bar, so that the music moves at one speed.
  const eighths = time.beats.includes(0.5)
  const perBeat = onlyChords(steps) ? gap / 2 : eighths ? Math.max(gap, GAP.eighth * 2) : gap
  const before = (eighths ? GAP.eighth : gap) / 2
  const lead = leadIn(key) + (clef === 'grand' ? 18 : 2) + (time.drawBars ? TIME_WIDTH : 0) + (references ? REFERENCE_WIDTH : 0)
  const line = lead + BEHIND
  const scale = Math.max(0.5, Math.min(LARGEST, height / layout.height, width / (line + AHEAD * gap)))
  place.current = () => {
    if (strip.current) strip.current.style.transform = `translate3d(${(BEHIND - BEFORE - shown.current * perBeat) * scale}px, 0, 0)`
  }
  // When paused, wait with the next note on the line.
  useEffect(() => {
    if (!on && !finished) {
      shown.current = time.at[resume.current]
      setIndex(resume.current)
    }
    place.current()
  }, [on, finished, time, perBeat, scale])

  const toggle = useCallback(() => setPlaying((p) => !p), [])
  const restart = () => {
    results.current = []
    resume.current = 0
    setMarks([])
    setPlaying(false)
    shown.current = 0
    setIndex(0)
    place.current()
  }
  const step = steps[index]
  const inBar = beat && placeInBar(beat.at, beatsPerBar)
  // The count-in is shown in large numbers of its own.
  const face = on && beat && inBar !== null && !beat.countIn ? { count: beat.at, inBar, accent: data.accent && inBar === 0 } : null
  const countingIn = on && (beat === null || beat.countIn)

  return (
    <main className="practice">
      <LessonTop title={title} onExit={onExit} done={from} count={index + 1} total={steps.length} />
      <Notices on={on} silent={silent} needsTap={needsTap} />

      <div className="sheet" ref={box}>
        {width > 0 && height > 0 && (
          <div className="scroll" style={{ height: layout.height * scale }}>
            <div className="now-line" style={{ left: line * scale, top: hasText ? (NAMES + (second ? SECOND_LINE : 0)) * scale : 0 }} />
            {/* A little too wide, so that its last bar line is out of sight. */}
            <Staff clef={clef} music={key} steps={NONE} layout={layout} width={Math.ceil(width + 8 * scale)} references={references} scale={scale} nameKey={nameKey}
              time={time.drawBars ? `${beatsPerBar}/4` : undefined}
              label={`Music staff, ${steps.length} steps that scroll to the left`} />
            <div className="scroll-window" style={{ left: lead * scale }}>
              <ScrollNotes strip={strip} clef={clef} music={key} steps={steps} marks={marks} names={data.showNames} spellOut={data.spellOut} layout={layout} scale={scale} time={time} perBeat={perBeat} before={before} />
            </div>
          </div>
        )}
      </div>

      {micState === 'on' && <LessonKeys steps={steps} step={step} open={data.keysOpen} width={width} ring={1.2} />}

      {micState === 'on' ? (
        <>
          <p className="feedback" role="status">
            {finished ? 'Done' : countingIn ? <span className="count-in">{beat === null ? 'Ready' : placeInBar(beat.at, beatsPerBar) + 1}</span>
              : on ? 'Play each note as it crosses the line'
              : from ? 'Paused. It counts you in again.' : 'Press play. It counts you in, then keeps going.'}
          </p>
          <div className="actions">
            <button className={on ? 'tool brief' : 'tool brief primary'} aria-label={on ? 'Pause' : 'Play'} title={on ? 'Pause' : 'Play'} onClick={toggle} disabled={finished}>
              {on ? <PauseIcon /> : <PlayIcon />}</button>
            <button className="tool brief" aria-label="Start over" title="Start over" onClick={restart} disabled={finished || (!from && !on)}><RestartIcon /></button>
            <button className="tool brief" popoverTarget="scroll-tempo" aria-label={`Tempo, ${tempo} beats per minute`} title="Tempo and click">
              {face ? <MetronomeFace beat={face} /> : <b>{tempo}</b>}</button>
            <button className="tool brief" aria-pressed={data.keysOpen} aria-label="Show keys" title="Show the keys" onClick={() => update({ keysOpen: !data.keysOpen })}><KeysIcon /></button>
            <ReferencesButton />
            <TempoPanel id="scroll-tempo" title="Tempo" max={most} onOpen={() => setPlaying(false)} />
          </div>
          <Meter bar={meter} />
        </>
      ) : <MicGate state={micState} onStart={startMic} />}
    </main>
  )
}
