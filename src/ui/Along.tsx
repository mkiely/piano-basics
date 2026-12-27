import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { startBeats } from '../audio/beats.ts'
import { mic } from '../audio/mic.ts'
import { speaker } from '../audio/speaker.ts'
import { countPractice } from '../count-practice.ts'
import { TEMPO } from '../data.ts'
import { stepAt } from '../music/pace.ts'
import { allReferences } from '../music/references.ts'
import { countIn, pulsesFrom, reach, space, tickOf, type Sheet } from '../music/sheet.ts'
import { ActiveTime } from '../practice-time.ts'
import { update, useData } from '../store.ts'
import { glide } from './glide.ts'
import { KeysIcon, PauseIcon, PlayIcon, RestartIcon } from './icons.tsx'
import { LessonKeys, LessonTop, Notices } from './LessonParts.tsx'
import { MetronomeFace } from './Metronome.tsx'
import { PieceNotes } from './PieceNotes.tsx'
import { ReferencesButton } from './ReferencesButton.tsx'
import { leadIn, REFERENCE_WIDTH, Staff, TIME_WIDTH } from './Staff.tsx'
import { OUTER, staffLayout } from './staff-layout.ts'
import { TempoPanel } from './TempoPanel.tsx'
import { useAwake } from './useAwake.ts'
import { useSize } from './useSize.ts'

interface Props {
  title: string
  sheet: Sheet
  /** Called often, with the practice time since the last call. */
  onTime: (ms: number) => void
  onDone: () => void
  onExit: () => void
}

const NONE: never[] = []
/** Staff units from the clef and signatures to the line where notes are due. */
const BEHIND = 60
/** Beats in view ahead of the line, at least. */
const AHEAD = 6
const LARGEST = 3.2

/** The player's own music at a set tempo, without listening. Each note is due when its middle crosses the line. The microphone stays off. */
export function Along({ title, sheet, onTime, onDone, onExit }: Props) {
  const { bars, clef, key, steps, stepsAt, total, marked } = sheet
  const data = useData()
  const { tempo } = data
  const [playing, setPlaying] = useState(false)
  const [blocked, setBlocked] = useState(false)
  /** The bar at the line. A pause goes back to its beginning. */
  const [bar, setBar] = useState(0)
  /** The step at the line, or next to reach it. */
  const [index, setIndex] = useState(0)
  /** The latest beat, and whether it only leads in to the music. */
  const [beat, setBeat] = useState<{ count: number; inBar: number; countIn: boolean } | null>(null)
  const [finished, setFinished] = useState(false)
  const latest = useRef({ data, onTime, onDone })
  latest.current = { data, onTime, onDone }
  const resume = useRef(0)
  resume.current = bar

  // A lesson before this one may have left it on for a while.
  useEffect(() => {
    mic.stop()
    return () => speaker.stop()
  }, [])
  useEffect(() => {
    const hide = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [])

  /** Where the music is drawn, in quarter notes. Kept while paused. */
  const shown = useRef(0)
  const place = useRef(() => {})

  useEffect(() => {
    if (!playing) return
    const first = resume.current
    const begin = bars[first].at
    const pulses = [...countIn(bars[first]), ...pulsesFrom(bars, first)]
    const tick = tickOf(pulses)
    /** By how many ticks after the first. */
    const due = new Map(pulses.map((p, i) => [Math.round((p.at - pulses[0].at) / tick), { ...p, count: i }]))
    /** Seconds in a quarter note. */
    const quarter = 60 / tempo / sheet.beat
    const practice = new ActiveTime()
    const spend = () => latest.current.onTime(practice.take())
    /** When the first beat is heard, on the audio clock. */
    let origin: number | null = null
    const placeNow = () => (origin === null ? null : pulses[0].at + (speaker.time - speaker.delay - origin) / quarter)

    const stopBeats = startBeats(() => tick * quarter, (when, count) => {
      origin ??= when - count * tick * quarter
      const pulse = due.get(count)
      if (!pulse) return undefined
      const { accent, clickSound } = latest.current.data
      if (clickSound) speaker.click(when, accent && pulse.inBar === 0)
      return () => setBeat({ count: pulse.count, inBar: pulse.inBar, countIn: pulse.at < begin - 0.01 })
    }, speaker)
    const following = setInterval(() => {
      const now = placeNow()
      if (now === null) return
      // Nobody can be heard playing, so all the time that the music moves counts.
      practice.active(performance.now())
      setBar(Math.max(first, bars.findLastIndex((b) => b.at <= now + 0.01)))
      setIndex(stepAt(stepsAt, Math.max(begin, now)))
      if (now >= total) {
        setFinished(true)
        setPlaying(false)
      }
    }, 33)
    const stopGliding = glide(placeNow, quarter, shown, () => place.current())
    const stopCounting = countPractice(practice, {
      spend,
      end: () => {
        practice.stop(performance.now())
        spend()
      },
    })
    return () => {
      stopBeats()
      clearInterval(following)
      stopGliding()
      stopCounting()
      setBeat(null)
    }
  }, [playing, sheet, bars, stepsAt, total, tempo])

  useEffect(() => {
    if (!finished) return
    const t = setTimeout(() => latest.current.onDone(), 700)
    return () => clearTimeout(t)
  }, [finished])
  const needsTap = useAwake(playing)

  // ---- Drawing
  const [box, { width, height }] = useSize()
  const strip = useRef<HTMLDivElement>(null)
  const { showNames: names } = data
  const references = data.showReferences ? data.references : undefined
  const spacing = useMemo(() => space(sheet, names), [sheet, names])
  const layout = useMemo(() => {
    const { top, height } = staffLayout(clef, steps, names, references ? allReferences(clef, key, references) : [])
    // Stems and tuplets that point away from the staff need more room than the notes.
    const { high, low } = reach(sheet)
    const above = Math.max(0, (high - OUTER[clef === 'bass' ? 'bass' : 'treble'].top) * 5 + 8 + (names ? 18 : 0) - top)
    const below = Math.max(0, (OUTER[clef === 'treble' ? 'treble' : 'bass'].bottom - low) * 5 + 8 - (height - top - (clef === 'grand' ? 138 : 40)))
    return { top: top + above, height: height + above + below }
  }, [sheet, clef, key, steps, names, references])
  const time = bars[bar].time
  const lead = leadIn(key) + (clef === 'grand' ? 18 : 2) + TIME_WIDTH + (references ? REFERENCE_WIDTH : 0)
  const line = lead + BEHIND
  const scale = Math.max(0.5, Math.min(LARGEST, height / layout.height, width / (line + AHEAD * sheet.beat * spacing.perQuarter)))
  place.current = () => {
    if (strip.current) strip.current.style.transform = `translate3d(${(BEHIND - spacing.x(shown.current)) * scale}px, 0, 0)`
  }
  // When paused, wait with the beginning of the bar on the line.
  useEffect(() => {
    if (!playing && !finished) {
      shown.current = bars[resume.current].at
      setIndex(stepAt(stepsAt, shown.current))
    }
    place.current()
  }, [playing, finished, bars, stepsAt, spacing, scale])
  /** The bars that are in view, or will be before the next one reaches the line. */
  const seen = spacing.x(bars[bar].at + bars[bar].lasts) + width / scale
  const after = bars.findIndex((b) => spacing.x(b.at) - 80 > seen)

  const toggle = useCallback(async () => {
    if (playing) return setPlaying(false)
    const ready = await speaker.start()
    setBlocked(!ready)
    setPlaying(ready && !document.hidden)
  }, [playing])
  const restart = () => {
    resume.current = 0
    setBar(0)
    setPlaying(false)
    shown.current = 0
    setIndex(0)
    place.current()
  }
  const face = playing && beat && !beat.countIn ? { ...beat, accent: data.accent && beat.inBar === 0 } : null
  const countingIn = playing && (beat === null || beat.countIn)
  const own = marked && Math.max(TEMPO.min, Math.min(TEMPO.max, marked))

  return (
    <main className="practice">
      <LessonTop title={title} back="Back" onExit={onExit} done={finished ? bars.length : bar} count={bar + 1} total={bars.length} label="Bars played" />
      <Notices on={playing} silent={false} needsTap={needsTap} />
      {blocked && <p className="notice" role="alert">The click couldn't start, and the music follows it. Close other apps that may be using the sound, then try again.</p>}

      <div className="sheet" ref={box}>
        {width > 0 && height > 0 && (
          <div className="scroll" style={{ height: layout.height * scale }}>
            <div className="now-line" style={{ left: line * scale, top: names ? 18 * scale : 0 }} />
            {/* A little too wide, so that its last bar line is out of sight. */}
            <Staff clef={clef} music={key} steps={NONE} layout={layout} width={Math.ceil(width + 8 * scale)} references={references} scale={scale}
              time={time.join('/')} label={`Music staff, ${bars.length} bars that scroll to the left`} />
            <div className="scroll-window" style={{ left: lead * scale }}>
              <PieceNotes strip={strip} sheet={sheet} spacing={spacing} layout={layout} scale={scale} names={names} first={Math.max(0, bar - 1)} end={after < 0 ? bars.length : after} />
            </div>
          </div>
        )}
      </div>

      <LessonKeys steps={steps} step={steps[index]} open={data.keysOpen} width={width} ring={1.2} />
      <p className="feedback" role="status">
        {finished ? 'Done' : countingIn ? <span className="count-in">{beat === null ? 'Ready' : beat.inBar + 1}</span>
          : playing ? 'Play each note as it crosses the line'
          : bar ? 'Paused. It counts you in again.' : 'Press play. It counts you in, and doesn\'t listen.'}
      </p>
      <div className="actions">
        <button className={playing ? 'tool brief' : 'tool brief primary'} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Play'} onClick={() => void toggle()} disabled={finished}>
          {playing ? <PauseIcon /> : <PlayIcon />}</button>
        <button className="tool brief" aria-label="Start over" title="Start over" onClick={restart} disabled={finished || (!bar && !playing)}><RestartIcon /></button>
        <button className="tool brief" popoverTarget="along-tempo" aria-label={`Tempo, ${tempo} beats per minute`} title="Tempo and click">
          {face ? <MetronomeFace beat={face} /> : <b>{tempo}</b>}</button>
        <button className="tool brief" aria-pressed={data.keysOpen} aria-label="Show keys" title="Show the keys" onClick={() => update({ keysOpen: !data.keysOpen })}><KeysIcon /></button>
        <ReferencesButton />
        <TempoPanel id="along-tempo" title="Tempo" fixedBar onOpen={() => setPlaying(false)}
          note="The click comes from this device, so you may not hear it in headphones plugged into your piano. The tempo button shows the beat too.">
          {own && <button onClick={() => update({ tempo: own })} disabled={tempo === own}>As written: {own}</button>}
        </TempoPanel>
      </div>
    </main>
  )
}
