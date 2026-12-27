import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { countPractice } from '../count-practice.ts'
import type { Clef, Exercise, Step } from '../music/lessons.ts'
import { choicesFor, hintFor, isAnswer, nearest } from '../music/naming.ts'
import { givenAway } from '../music/references.ts'
import { fullName, isBlack, pitchName, type Note } from '../music/theory.ts'
import { ActiveTime } from '../practice-time.ts'
import { StepClock, type Outcome } from '../progress.ts'
import { useData } from '../store.ts'
import { EyeIcon, SkipIcon } from './icons.tsx'
import { LessonTop } from './LessonParts.tsx'
import { ReferencesButton } from './ReferencesButton.tsx'
import { Staff } from './Staff.tsx'
import { useLines } from './useLines.ts'
import { useAwake } from './useAwake.ts'

interface Props { title: string; clef: Clef;
  /** Single notes only. */
  exercise: Exercise
  /** The lesson is in the exercise's key, so it can be named. */
  inKey?: boolean
  /** Which steps the player keeps getting wrong at the piano. */
  careful?: boolean[]
  /** Called often, with the practice time since the last call. */
  onTime: (ms: number) => void
  onDone: (results: Outcome[]) => void; onExit: () => void }

/** Wrong answers before the right button is lit, as in lessons at the piano. */
const ENOUGH_TRIES = 3

/** Sight reading away from the piano: each note is named on a button, so the microphone is never opened. */
export function Naming({ title, clef, exercise, inKey = false, careful, onTime, onDone, onExit }: Props) {
  const { steps, key } = exercise
  const data = useData()
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<Omit<Outcome, 'step'>[]>([])
  /** Wrong answers to the current note. */
  const [wrongs, setWrongs] = useState<Note[]>([])
  const [revealed, setRevealed] = useState(false)
  const [idle, setIdle] = useState(false)
  const latest = useRef({ onTime, onDone })
  latest.current = { onTime, onDone }

  const step = steps[index] as Step | undefined
  const asked = step?.notes[0]
  const wrong = wrongs.at(-1) ?? null
  const hinting = revealed || wrongs.length >= ENOUGH_TRIES
  const choices = useMemo(() => choicesFor(key), [key])

  const nameKey = data.spellOut && inKey
  const words = useMemo(() => ({ key: nameKey }), [nameKey])
  const { box, labels, staff } = useLines({ clef, exercise, index, results, careful, references: data.showReferences ? data.references : undefined, hasText: false, words, column: 44 })
  // Also when the labels are turned on and off again within the step.
  const helped = useRef(false)
  const given = !!step && givenAway(step, labels)
  useEffect(() => { if (hinting || given) helped.current = true }, [hinting, given, index])

  const clock = useRef<StepClock>(null!)
  clock.current ??= new StepClock()
  const practice = useRef<ActiveTime>(null!)
  practice.current ??= new ActiveTime()
  const spend = useCallback(() => latest.current.onTime(practice.current.take()), [])

  const advance = (skipped = false) => {
    const clean = !skipped && !revealed && !wrongs.length
    const result = { clean, skipped, helped: helped.current, wrong: wrongs, ms: clock.current.lap(performance.now(), !skipped) }
    setResults((r) => [...r, result])
    helped.current = false
    setIndex((i) => i + 1)
    setWrongs([])
    setRevealed(false)
    spend()
  }
  const answer = (choice: Note) => {
    if (!asked) return
    if (isAnswer(choice, asked)) advance()
    else setWrongs((w) => [...w, nearest(choice, asked)])
  }

  const reading = !!step
  useEffect(() => {
    if (!reading) return
    const start = () => {
      const now = performance.now()
      clock.current.run(now)
      practice.current.active(now)
      setIdle(false)
    }
    const end = (at: number) => {
      practice.current.stop(performance.now())
      clock.current.pause(at)
      spend()
    }
    const watch = setInterval(() => {
      const ended = practice.current.idle(performance.now())
      if (ended === null) return
      end(ended)
      setIdle(true)
    }, 1000)
    start()
    const stop = countPractice(practice.current, {
      spend, active: start,
      // The next tap carries on.
      end: () => {
        end(performance.now())
        setIdle(true)
      },
    })
    return () => {
      clearInterval(watch)
      stop()
    }
  }, [reading, spend])
  // Answering is tapping, so there is no need to ask for a tap.
  useAwake(reading && !idle)

  useEffect(() => {
    if (index < steps.length) return
    const t = setTimeout(() => latest.current.onDone(steps.map((s, i) => ({ step: s, ...results[i] }))), 700)
    return () => clearTimeout(t)
  }, [index, steps, results])

  const message = !asked ? 'Done'
    : idle ? 'Paused. Tap to carry on.'
    : hinting ? `This is ${fullName(asked)}. Tap ${pitchName(asked)}.`
    : wrong ? hintFor(asked, wrong)
    : `${careful?.[index] ? 'Take care. ' : ''}Name the highlighted note`
  return (
    <main className="practice">
      <LessonTop title={title} onExit={onExit} done={index} count={index + 1} total={steps.length} />

      <div className="sheet" ref={box}>
        {staff && <Staff {...staff} wrong={hinting ? null : wrong} nameKey={nameKey} />}
      </div>

      <div className="answers" role="group" aria-label="Note names">
        {choices.map((c, i) => (
          // Sharps and flats sit between their neighbours, as on the piano. Column 1 is the left half of C.
          <button key={i} className={isBlack(c.midi) ? 'black' : undefined} disabled={!asked} onClick={() => answer(c)}
            style={{ '--at': isBlack(c.midi) ? 2 * (choices[i - 1].letter + 1) : 2 * c.letter + 1 } as CSSProperties}
            data-state={asked && hinting && isAnswer(c, asked) ? 'show' : wrongs.some((w) => isAnswer(c, w)) ? 'wrong' : undefined}>{pitchName(c)}</button>
        ))}
      </div>

      <p className="feedback" role="status" data-tone={wrong && !hinting && !idle ? 'bad' : undefined}>{message}</p>
      <div className="actions">
        <button className="tool" aria-label="Show answer" title="Show the answer for this note" onClick={() => setRevealed(true)} disabled={hinting || !step}><EyeIcon /><span>Show answer</span></button>
        <ReferencesButton />
        <button className="tool" aria-label="Skip" title="Skip" onClick={() => advance(true)} disabled={!step}><SkipIcon /><span>Skip</span></button>
      </div>
    </main>
  )
}
