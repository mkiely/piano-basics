import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Detector, LOOK_MS } from '../audio/detector.ts'
import { mic, simulated } from '../audio/mic.ts'
import { askFor, isUnheard, phraseStart } from '../by-ear.ts'
import { countPractice } from '../count-practice.ts'
import { alsoSounding, checked, describe, PHRASE, type Clef, type Exercise, type Step } from '../music/lessons.ts'
import { givenAway } from '../music/references.ts'
import { signature, usesFlats, type KeyName } from '../music/signatures.ts'
import { fromMidi, fullName, pitchName, position, type Note } from '../music/theory.ts'
import { ActiveTime } from '../practice-time.ts'
import { canReadNext, isHidden } from '../read-ahead.ts'
import { StepClock, type Outcome } from '../progress.ts'
import { FLOORS, update, useData } from '../store.ts'
import { plural } from '../words.ts'
import { Extras } from './Extras.tsx'
import { EyeIcon, KeysIcon, SkipIcon, SpeakerIcon } from './icons.tsx'
import { LessonKeys, LessonTop, Notices } from './LessonParts.tsx'
import { Meter, useMeter } from './Meter.tsx'
import { MicGate } from './MicGate.tsx'
import { Staff } from './Staff.tsx'
import { needsSecondLine } from './staff-layout.ts'
import { useLines } from './useLines.ts'
import { useMic } from './useMic.ts'
import { useAwake } from './useAwake.ts'

interface Props { title: string; clef: Clef; exercise: Exercise;
  /** The lesson is in the exercise's key, so it can be named. */
  inKey?: boolean
  /** Which steps the player keeps getting wrong. */
  careful?: boolean[]
  /** Hide each note when its turn comes. */
  readAhead?: boolean
  /** Each phrase is played aloud, and only its first note is on the staff. */
  byEar?: boolean
  /** Its notes are written as long as they should last, so they can be judged by the tempo. */
  timed?: boolean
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

export function Practice({ title, clef, exercise, inKey = false, careful, readAhead = false, byEar = false, timed = false, test, onTime, onDone, onExit }: Props) {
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
  // The hint was closed again. Apart from `revealed`, because the step still had help.
  const [dismissed, setDismissed] = useState(false)
  // The current step could be read before its turn, and hasn't been shown again since.
  const [ahead, setAhead] = useState(false)
  const [sounding, setSounding] = useState(false)
  const [silent, setSilent] = useState(false)
  const [idle, setIdle] = useState(false)
  const [meter, showLevel] = useMeter()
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
  const tempo = useRef<number | undefined>(undefined)
  tempo.current = timed ? data.tempo : undefined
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
    const result = { clean, skipped, helped: helped.current, wrong: wrongs.current, ms: clock.current.lap(performance.now(), !skipped), ...(tempo.current && { tempo: tempo.current }) }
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
    setDismissed(false)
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
    const stop = countPractice(practice.current, { spend: () => spend.current(practice.current.take()), end, active })
    return () => {
      stop()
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
      showLevel(r.level)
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
    }, LOOK_MS)
    return () => {
      clearInterval(timer)
      watch.pause(performance.now())
    }
  }, [listening, detector, index, steps, key, advance, active, showLevel])

  useEffect(() => {
    if (index < steps.length) return
    const t = setTimeout(() => done.current(steps.map((s, i) => ({ step: s, ...results[i] })), guided.current), 700)
    return () => clearTimeout(t)
  }, [index, steps, results])

  // From the moment the mic is asked for, while the tap that asked still counts. While paused the mic stays on, so that
  // a note can start things again.
  const inUse = (micState === 'starting' || micState === 'on') && !idle
  const needsTap = useAwake(inUse)

  // In a test the signature has to be read. Chords stay in words, because their names stay too.
  const nameKey = data.spellOut && inKey && !test
  const words = useMemo(() => ({ key: nameKey, second: data.spellOut && !data.showNames && needsSecondLine(steps) }), [nameKey, data.spellOut, data.showNames, steps])
  const { box, width, labels, start, end, visible, staff } = useLines({
    clef, exercise, index, results, careful, references: data.showReferences ? data.references : undefined, hasText: data.showNames || steps.some((s) => s.label || s.bar !== undefined), words,
    column: steps[0].notes.length === 1 && !steps[0].staves ? 44 : data.showNames ? 64 : 52, together: byEar ? PHRASE : 1,
  })
  nextInView.current = canReadNext(index, start, end)

  const hinting = !test && !dismissed && (revealed || mistakes >= 3)
  const showKeys = hinting || data.keysOpen
  // Keys that opened as a hint leave their space empty until the next line, or the music would jump as soon as the right note is played.
  const [hintedLine, setHintedLine] = useState<number | null>(null)
  useEffect(() => { if (hinting) setHintedLine(start) }, [hinting, start])
  const keysDrawn = micState === 'on' && (showKeys || simulated)
  const gap = !keysDrawn && hintedLine === start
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
  // Lessons without an accepted fingering don't offer it.
  const hasFingers = useMemo(() => steps.some((s) => s.fingers), [steps])

  const hearWord = byEar ? 'Hear again' : 'Hear it'
  const showWord = step && step.notes.length > 1 ? 'Show keys' : 'Show key'
  const toggleHint = () => {
    if (!hinting) setRevealed(true)
    setDismissed(hinting)
  }
  const toggleAlways = () => {
    // Turning it off closes the keys, even if a hint had opened them too.
    if (data.keysOpen && hinting) setDismissed(true)
    update({ keysOpen: !data.keysOpen })
  }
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
      <LessonTop title={title} onExit={onExit} done={(test?.before ?? 0) + index} count={(test?.before ?? 0) + Math.min(index + 1, steps.length)} total={test?.total ?? steps.length} />
      <Notices on={micState === 'on'} silent={silent} needsTap={needsTap} />

      <div className={test || keysDrawn || gap ? 'sheet' : 'sheet spare'} ref={box}>
        {staff && <Staff {...staff} hidden={hiding} present={present} wrong={wrong} names={data.showNames} labels spellOut={data.spellOut} nameKey={nameKey} />}
      </div>

      {micState === 'on' && <LessonKeys steps={steps} step={step} open={showKeys} width={width} ring={2.5} />}
      {gap && <div className="keys" aria-hidden />}

      {micState === 'on' ? (
        <>
          <p className="feedback" role="status" data-tone={wrong ? 'bad' : undefined}>
            {!step ? 'Done' : idle ? 'Paused. Play a note or tap to carry on.' : sounding ? `${test && byEar && !index ? `${test.intro} ` : ''}Listen…` : hidden ? `Play the note you just read.${nextInView.current ? ' Look at the next one.' : ''}` : `${careful?.[index] && !wrong && !hinting && !present.length && !step.hold ? 'Take care. ' : ''}${test && !byEar && !index && !wrong && !present.length ? `${test.intro} ` : ''}${byEar && !wrong && !hinting ? askFor(index, steps.length, fullName(steps[phraseStart(index)].notes[0])) : message(step, wrong, present, hinting, data.spellOut, test ? undefined : key)}`}
          </p>
          <div className="actions">
            {!test && (
              <>
                <button className="tool" aria-pressed={hinting} aria-label={showWord} title={hinting ? 'Hide the keys' : `${showWord} for this step`} onClick={toggleHint} disabled={data.keysOpen || !step}><EyeIcon /><span>{showWord}</span></button>
                <button className="tool" aria-pressed={data.keysOpen} aria-label="Always show" title="Always show the keys" onClick={toggleAlways}><KeysIcon /><span>Always show</span></button>
              </>
            )}
            {/* Played by ear, hearing it is the question and not a hint. */}
            {(!test || byEar) && <button className="tool" aria-label={hearWord} title={hearWord} onClick={hear} disabled={sounding || !step}><SpeakerIcon /><span>{hearWord}</span></button>}
            <button className="tool" aria-label="Skip" title="Skip" onClick={() => advance(false, true)} disabled={sounding || !step}><SkipIcon /><span>Skip</span></button>
            {!test && <Extras hasFingers={hasFingers} showKeys={showKeys} />}
          </div>
          <Meter bar={meter} />
        </>
      ) : <MicGate state={micState} onStart={startMic} />}
    </main>
  )
}

function message(step: Step, wrong: Note | null, present: number[], hinting: boolean, spellOut: boolean, key?: KeyName): string {
  const { notes } = step
  if (hinting) return `Play ${notes.map(fullName).join(', ')}`
  if (notes.length > 1) {
    if (wrong) return `Heard ${fullName(wrong)}, which isn't one of these notes. Lift and try again.`
    const sure = checked(step).length
    if (present.length) return `${present.length} of ${sure} heard. Hold them and add the rest.`
    if (sure < notes.length) return notes.length === 2 ? 'Play both notes. Only the lower one is checked.' : `Play all ${notes.length} notes. Only ${sure === 1 ? 'the lowest is' : `${sure} are`} checked.`
    return step.label && notes.length > 2 ? `Play ${describe(step, spellOut)}, all ${notes.length} notes together` : 'Play both notes together'
  }
  if (!wrong && step.hold && step.staves) return 'Keep the longer notes down, play the highlighted note'
  if (!wrong) return step.hold ? `Hold the ${step.hold[0].midi < 60 ? 'left' : 'right'} hand, play the highlighted note` : 'Play the highlighted note'
  const away = position(notes[0]) - position(wrong)
  const way = away > 0 ? 'higher' : 'lower'
  const count = Math.abs(away)
  if (away === 0) {
    const { letter, alter } = notes[0]
    const inKey = key && alter && signature[key][letter] === alter
    return `That was ${fullName(wrong)}. ${inKey ? `The key signature makes every ${pitchName({ ...notes[0], alter: 0 })} ${alter > 0 ? 'sharp' : 'flat'}.` : 'Check the sharps and flats.'}`
  }
  if (pitchName(notes[0]) === pitchName(wrong)) return `That was ${fullName(wrong)}: right letter, but it should be ${count === 7 ? 'an octave' : `${count / 7} octaves`} ${way}.`
  return `That was ${fullName(wrong)}. Go ${plural(count, 'step')} ${way}.`
}
