import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Detector } from '../audio/detector.ts'
import { mic, simulated } from '../audio/mic.ts'
import { askFor, isUnheard, phraseStart } from '../by-ear.ts'
import { alsoSounding, checked, describe, PHRASE, type Clef, type Exercise, type Step } from '../music/lessons.ts'
import { allReferences, givenAway } from '../music/references.ts'
import { usesFlats } from '../music/signatures.ts'
import { pianoRange } from '../piano.ts'
import { fromMidi, fullName, pitchName, position, type Note } from '../music/theory.ts'
import { ActiveTime } from '../practice-time.ts'
import { canReadNext, isHidden } from '../read-ahead.ts'
import { StepClock, type Outcome } from '../progress.ts'
import { FLOORS, update, useData } from '../store.ts'
import { setLive } from '../timer.ts'
import { keepAwake } from '../wake.ts'
import { Extras } from './Extras.tsx'
import { EyeIcon, KeysIcon, SkipIcon, SpeakerIcon } from './icons.tsx'
import { Keyboard } from './Keyboard.tsx'
import { MicGate } from './MicGate.tsx'
import { leadIn, REFERENCE_WIDTH, Staff, type Mark } from './Staff.tsx'
import { staffLayout } from './staff-layout.ts'
import { Timer } from './Timer.tsx'
import { silentHelp, useMic } from './useMic.ts'

interface Props { title: string; clef: Clef; exercise: Exercise;
  /** Which steps the player keeps getting wrong. */
  careful?: boolean[]
  /** Hide each note when its turn comes. */
  readAhead?: boolean
  /** Each phrase is played aloud, and only its first note is on the staff. */
  byEar?: boolean
  /** Part of a test, so nothing on screen may help. */
  test?: {
    /** Said until the first note is played. */
    intro: string
    /** Steps in the parts already played, and in the whole test. */
    before: number; total: number
    /** The last notes of the part before, which may still sound. */
    ringing: Note[]
  }
  /** Called often, with the practice time since the last call. */
  onTime: (ms: number) => void
  onDone: (results: Outcome[], guided: boolean) => void; onExit: () => void }

const NONE: number[] = []
/** For phrases played aloud: milliseconds before the first note, so the last answer can fade, and from one note to the next. */
const BREATH = 600
const SPACING = 700

export function Practice({ title, clef, exercise, careful, readAhead = false, byEar = false, test, onTime, onDone, onExit }: Props) {
  const { steps, key } = exercise
  const saved = useData()
  const data = useMemo(() => (test ? { ...saved, keysOpen: false, showNames: false, showReferences: false } : saved), [saved, !test])
  const [micState, startMic] = useMic()
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<Omit<Outcome, 'step'>[]>([])
  const [present, setPresent] = useState(NONE)
  const [wrong, setWrong] = useState<Note | null>(null)
  const [mistakes, setMistakes] = useState(0)
  const [revealed, setRevealed] = useState(false)
  // The current step could be read before its turn, and hasn't been shown again since.
  const [ahead, setAhead] = useState(false)
  const [sounding, setSounding] = useState(false)
  const [silent, setSilent] = useState(false)
  const [idle, setIdle] = useState(false)
  const [shown, setShown] = useState(0)
  const meter = useRef<HTMLSpanElement>(null)
  // True once any note was played with the strip kept open.
  const guided = useRef(false)
  const done = useRef(onDone)
  done.current = onDone
  const spend = useRef(onTime)
  spend.current = onTime

  const ringing = useRef(test?.ringing ?? [])
  const step = steps[index] as Step | undefined
  const listening = micState === 'on' && !sounding && !!step

  const keysOpen = useRef(data.keysOpen)
  keysOpen.current = data.keysOpen
  const clock = useRef<StepClock>(null!)
  clock.current ??= new StepClock()
  const practice = useRef<ActiveTime>(null!)
  practice.current ??= new ActiveTime()
  // About the current step. Kept out of state because nothing on screen needs them.
  const wrongs = useRef<Note[]>([])
  const helped = useRef(false)
  const nextInView = useRef(false)
  const advance = useCallback((clean: boolean, skipped = false) => {
    if (keysOpen.current) guided.current = true
    const result = { clean, skipped, helped: helped.current, wrong: wrongs.current, ms: clock.current.lap(performance.now(), !skipped) }
    setResults((r) => [...r, result])
    spend.current(practice.current.take())
    wrongs.current = []
    helped.current = false
    setIndex((i) => i + 1)
    setAhead(nextInView.current)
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

  // Practice time also counts while a note is played aloud, unlike the time for each step.
  const practising = micState === 'on' && !!step
  /** Something was played or tapped, so the player is there. */
  const active = useCallback(() => {
    const now = performance.now()
    if (!practice.current.running) clock.current.run(now)
    practice.current.active(now)
    setIdle(false)
  }, [])
  useEffect(() => {
    if (!practising) return
    const end = () => {
      const now = performance.now()
      practice.current.stop(now)
      clock.current.pause(now)
      spend.current(practice.current.take())
    }
    // Straight away, because a phone may stop the page before React gets to it.
    const hide = () => { if (document.hidden) end() }
    practice.current.run(performance.now())
    setLive({
      pending: () => practice.current.pending(performance.now()),
      running: () => practice.current.running,
      flush: () => {
        if (practice.current.running) practice.current.active(performance.now())
        spend.current(practice.current.take())
      },
    })
    document.addEventListener('visibilitychange', hide)
    document.addEventListener('pointerdown', active)
    document.addEventListener('keydown', active)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      document.removeEventListener('pointerdown', active)
      document.removeEventListener('keydown', active)
      end()
      setLive(null)
      setIdle(false)
    }
  }, [practising, active])

  useEffect(() => {
    if (!listening || !detector) return
    const current = steps[index]
    detector.setTarget(checked(current).map((n) => n.midi), (index ? steps[index - 1].notes : ringing.current).map((n) => n.midi), alsoSounding(current).map((n) => n.midi))
    const buffer = new Float32Array(detector.size)
    const flats = usesFlats(key) || current.notes.some((n) => n.alter < 0)
    let last = ''
    const { current: watch } = clock
    watch.run(performance.now())
    const timer = setInterval(() => {
      mic.read(buffer)
      setSilent(mic.silent)
      const r = detector.process(buffer, performance.now())
      if (meter.current) meter.current.style.transform = `scaleX(${meterLevel(r.level)})`
      const chordHeard = current.notes.length > 1 && r.present.join() !== last
      if (r.correct || r.wrong !== null || (chordHeard && r.present.length)) active()
      else {
        const ended = practice.current.idle(performance.now())
        if (ended !== null) {
          watch.pause(ended)
          spend.current(practice.current.take())
          setIdle(true)
        }
      }
      if (r.correct) {
        clearInterval(timer)
        advance(cleanRef.current)
        return
      }
      if (r.wrong !== null) {
        const heard = fromMidi(r.wrong, flats)
        wrongs.current.push(heard)
        setWrong(heard)
        setMistakes((m) => m + 1)
      }
      if (chordHeard) {
        last = r.present.join()
        setPresent(r.present)
      }
    }, 33)
    return () => {
      clearInterval(timer)
      watch.pause(performance.now())
    }
  }, [listening, detector, index, steps, key, advance, active])

  useEffect(() => {
    if (index < steps.length) return
    const t = setTimeout(() => done.current(steps.map((s, i) => ({ step: s, ...results[i] })), guided.current), 700)
    return () => clearTimeout(t)
  }, [index, steps, results])

  // From the moment the mic is asked for, while the tap that asked still counts. When nobody is playing, the screen may go
  // to sleep. The mic stays on until then, so that a note can start things again.
  const inUse = (micState === 'starting' || micState === 'on') && !idle
  const [needsTap, setNeedsTap] = useState(false)
  useEffect(() => (inUse ? keepAwake(setNeedsTap) : undefined), [inUse])

  // Lines of music. Let the last green note show before turning the page.
  const box = useRef<HTMLDivElement>(null)
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setSize({ width: Math.floor(e.contentRect.width), height: Math.floor(e.contentRect.height) }))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  const hasText = data.showNames || steps.some((s) => s.label || s.bar !== undefined)
  const references = data.showReferences ? data.references : undefined
  const labels = useMemo(() => (references ? allReferences(clef, key, references) : []), [clef, key, references])
  const plain = useMemo(() => staffLayout(clef, steps, hasText).height, [clef, steps, hasText])
  const layout = useMemo(() => staffLayout(clef, steps, hasText, labels), [clef, steps, hasText, labels])
  const { perPage, scale } = fit(width, height, {
    plain,
    units: layout.height,
    lead: leadIn(key) + (clef === 'grand' ? 28 : 12),
    extra: data.showReferences ? REFERENCE_WIDTH : 0,
    column: steps[0].notes.length === 1 && !steps[0].staves ? 44 : data.showNames ? 64 : 52,
    total: steps.length,
    together: byEar ? PHRASE : 1,
  })
  // Follows the index with a delay, so a resize re-flows at once but a page turn waits.
  useEffect(() => {
    const t = setTimeout(() => setShown(index), 350)
    return () => clearTimeout(t)
  }, [index])
  const page = Math.floor(Math.min(shown, steps.length - 1) / perPage)

  const start = page * perPage
  nextInView.current = canReadNext(index, start, Math.min(start + perPage, steps.length))
  const visible = useMemo(() => {
    const slice: Step[] = steps.slice(start, start + perPage)
    // Keep columns the same width on a short last line.
    while (slice.length < perPage) slice.push({ notes: [] })
    return slice
  }, [steps, start, perPage])
  const marks = useMemo(
    () => visible.map((_, i): Mark => {
      const at = start + i
      return at < index ? (results[at].clean ? 'clean' : 'missed') : at === index ? 'current' : 'todo'
    }),
    [visible, start, index, results],
  )

  const hinting = !test && (revealed || mistakes >= 3)
  const showKeys = hinting || data.keysOpen
  // A label on the note itself names it, as the keys do.
  const given = !!step && givenAway(step, labels)
  // Also when they are opened and closed again within the step.
  useEffect(() => { if (showKeys || given) helped.current = true }, [showKeys, given, index])
  // Once shown it stays, so that coming back from a pause doesn't take it away again.
  const away = idle || micState !== 'on'
  useEffect(() => { if (showKeys || away) setAhead(false) }, [showKeys, away, index])
  const hidden = isHidden({ readAhead, ahead, first: index === start, mistakes, showKeys, away })
  const hiding = useMemo(
    () => visible.map((_, i) => (byEar ? isUnheard(start + i, { index, showKeys }) : hidden && start + i === index)),
    [visible, start, index, byEar, showKeys, hidden],
  )
  const cares = useMemo(() => careful && visible.map((_, i) => !!careful[start + i]), [careful, visible, start])
  // Lessons without an accepted fingering don't offer it.
  const hasFingers = useMemo(() => steps.some((s) => s.fingers), [steps])
  const fingers = showKeys && data.showFingers ? step?.fingers : undefined
  const all = useMemo(() => steps.flatMap((s) => s.notes.map((n) => n.midi)), [steps])

  const hearWord = byEar ? 'Hear again' : 'Hear it'
  const showWord = step && step.notes.length > 1 ? 'Show keys' : 'Show key'
  // A new phrase is played by itself, and again after a break, since it may have been forgotten.
  const phrase = byEar && micState === 'on' && step ? phraseStart(index) : null
  const [replays, setReplays] = useState(0)
  useEffect(() => {
    if (phrase === null) return
    // Stop listening while the speaker plays, or the app would hear itself.
    setSounding(true)
    const notes = steps.slice(phrase, phrase + PHRASE)
    const at = (i: number) => BREATH + i * SPACING
    const timers = [
      ...notes.map((s, i) => setTimeout(() => mic.sound(s.notes.map((n) => n.midi), 0.9), at(i))),
      setTimeout(() => setSounding(false), at(notes.length - 1) + 1000),
    ]
    return () => timers.forEach(clearTimeout)
  }, [phrase, steps, replays])
  const hear = () => {
    if (!step) return
    if (byEar) return setReplays((r) => r + 1)
    helped.current = true
    // Stop listening while the speaker plays, or the app would hear itself.
    setSounding(true)
    mic.sound(step.notes.map((n) => n.midi))
    setTimeout(() => setSounding(false), 1400)
  }

  return (
    <main className="practice">
      <header className="bar">
        <button className="quiet" onClick={onExit} aria-label="Lessons" title="Lessons">←</button>
        <h1>{title}</h1>
        <span className="end">
          <span className="count">{(test?.before ?? 0) + Math.min(index + 1, steps.length)} / {test?.total ?? steps.length}</span>
          <Timer />
        </span>
      </header>
      <progress value={(test?.before ?? 0) + index} max={test?.total ?? steps.length} aria-label="Lesson progress" />

      {simulated && <p className="notice">Simulator: the microphone is not used. Click the keys to play. <a href={`./${location.hash}`}>Use the microphone instead</a></p>}
      {micState === 'on' && silent && <p className="notice" role="alert">{silentHelp()}</p>}
      {micState === 'on' && !silent && !simulated && needsTap && <p className="notice" role="status">Tap anywhere to keep the screen on while you play.</p>}

      <div className="sheet" ref={box}>
        {width > 0 && height > 0 && (
          <Staff clef={clef} music={key} steps={visible} marks={marks} careful={cares} hidden={hiding} present={present} wrong={wrong} layout={layout} width={width}
            names={data.showNames} labels references={references} scale={scale} label={`Music staff, item ${Math.min(index + 1, steps.length)} of ${steps.length}`} />
        )}
      </div>

      {(showKeys || simulated) && micState === 'on' && (
        <div className="keys">
          <Keyboard piano={pianoRange(data)} low={Math.min(...all)} high={Math.max(...all)} minOctaves={width >= 600 ? 3 : 1}
            show={showKeys && step ? step.notes.map((n) => n.midi) : NONE} fingers={fingers}
            hint={fingers && step?.notes.map((n, i) => `${fullName(n)}, finger ${fingers[i]}`).join('; ')}
            onPlay={simulated ? (m) => mic.sound([m], 2.5) : undefined} />
        </div>
      )}

      {micState === 'on' ? (
        <>
          <p className="feedback" role="status" data-tone={wrong ? 'bad' : undefined}>
            {!step ? 'Done' : idle ? 'Paused. Play a note or tap to carry on.' : sounding ? `${test && byEar && !index ? `${test.intro} ` : ''}Listen…` : hidden ? `Play the note you just read.${nextInView.current ? ' Look at the next one.' : ''}` : `${careful?.[index] && !wrong && !hinting && !present.length && !step.hold ? 'Take care. ' : ''}${test && !byEar && !index && !wrong && !present.length ? `${test.intro} ` : ''}${byEar && !wrong && !hinting ? askFor(index, steps.length, fullName(steps[phraseStart(index)].notes[0])) : message(step, wrong, present, hinting)}`}
          </p>
          <div className="actions">
            {!test && (
              <>
                <button className="tool" aria-label={showWord} title={`${showWord} for this step`} onClick={() => setRevealed(true)} disabled={showKeys || !step}><EyeIcon /><span>{showWord}</span></button>
                <button className="tool" aria-pressed={data.keysOpen} aria-label="Always show" title="Always show the keys" onClick={() => update({ keysOpen: !data.keysOpen })}><KeysIcon /><span>Always show</span></button>
              </>
            )}
            {/* Played by ear, hearing it is the question and not a hint. */}
            {(!test || byEar) && <button className="tool" aria-label={hearWord} title={hearWord} onClick={hear} disabled={sounding || !step}><SpeakerIcon /><span>{hearWord}</span></button>}
            <button className="tool" aria-label="Skip" title="Skip" onClick={() => advance(false, true)} disabled={sounding || !step}><SkipIcon /><span>Skip</span></button>
            {!test && <Extras hasFingers={hasFingers} showKeys={showKeys} />}
          </div>
          <div className="meter" title="Microphone level"><span ref={meter} /></div>
        </>
      ) : <MicGate state={micState} onStart={startMic} />}
    </main>
  )
}

interface Needs { units: number;
  /** The same without the reference notes. */
  plain: number
  lead: number;
  /** Space the reference notes add to `lead`. */
  extra: number
  column: number; total: number;
  /** Never split this many steps between two lines. */
  together: number }

/**
 * Make the music as large as the space allows while keeping enough notes in view to read ahead.
 * The number per line ignores the keyboard strip and the reference notes, so showing them never moves the player's place.
 */
export function fit(width: number, height: number, { units, plain, lead, extra, column, total, together }: Needs) {
  if (!width || !height) return { perPage: 1, scale: 1 }
  const [fewest, most] = width >= 600 ? [6, 8] : [4, 5]
  const widest = width / (lead + Math.min(fewest, total) * column)
  const roomy = Math.min(widest, (window.innerHeight - 90) / plain)
  const count = Math.max(1, Math.min(total, most, Math.max(fewest, Math.floor((width / roomy - lead) / column))))
  const perPage = Math.max(together, count - (count % together))
  return { perPage, scale: Math.max(0.5, Math.min(width / (lead + extra + perPage * column), height / units)) }
}

export const meterLevel = (rms: number) => Math.max(0, Math.min(1, 1 + Math.log10(rms + 1e-6) / 3.2))

function message(step: Step, wrong: Note | null, present: number[], hinting: boolean): string {
  const { notes } = step
  if (hinting) return `Play ${notes.map(fullName).join(', ')}`
  if (notes.length > 1) {
    if (wrong) return `Heard ${fullName(wrong)}, which isn't one of these notes. Lift and try again.`
    const sure = checked(step).length
    if (present.length) return `${present.length} of ${sure} heard. Hold them and add the rest.`
    if (sure < notes.length) return notes.length === 2 ? 'Play both notes. Only the lower one is checked.' : `Play all ${notes.length} notes. Only ${sure === 1 ? 'the lowest is' : `${sure} are`} checked.`
    return step.label && notes.length > 2 ? `Play ${describe(step)}, all ${notes.length} notes together` : 'Play both notes together'
  }
  if (!wrong && step.hold && step.staves) return 'Keep the longer notes down, play the highlighted note'
  if (!wrong) return step.hold ? `Hold the ${step.hold[0].midi < 60 ? 'left' : 'right'} hand, play the highlighted note` : 'Play the highlighted note'
  const away = position(notes[0]) - position(wrong)
  const way = away > 0 ? 'higher' : 'lower'
  const count = Math.abs(away)
  if (away === 0) return `That was ${fullName(wrong)}. Check the sharps and flats.`
  if (pitchName(notes[0]) === pitchName(wrong)) return `That was ${fullName(wrong)}: right letter, but it should be ${count === 7 ? 'an octave' : `${count / 7} octaves`} ${way}.`
  return `That was ${fullName(wrong)}. Go ${count} ${count === 1 ? 'step' : 'steps'} ${way}.`
}
