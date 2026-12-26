import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Clef, Exercise, Step } from '../music/lessons.ts'
import { choicesFor, hintFor, isAnswer, nearest } from '../music/naming.ts'
import { allReferences, givenAway } from '../music/references.ts'
import { fullName, isBlack, pitchName, type Note } from '../music/theory.ts'
import { ActiveTime } from '../practice-time.ts'
import { StepClock, type Outcome } from '../progress.ts'
import { update, useData } from '../store.ts'
import { setLive } from '../timer.ts'
import { keepAwake } from '../wake.ts'
import { EyeIcon, ReferenceIcon, SkipIcon } from './icons.tsx'
import { fit } from './Practice.tsx'
import { leadIn, REFERENCE_WIDTH, Staff, type Mark } from './Staff.tsx'
import { staffLayout } from './staff-layout.ts'
import { Timer } from './Timer.tsx'

interface Props { title: string; clef: Clef;
  /** Single notes only. */
  exercise: Exercise
  /** Which steps the player keeps getting wrong at the piano. */
  careful?: boolean[]
  /** Called often, with the practice time since the last call. */
  onTime: (ms: number) => void
  onDone: (results: Outcome[]) => void; onExit: () => void }

/** Wrong answers before the right button is lit, as in lessons at the piano. */
const ENOUGH_TRIES = 3

/** Sight reading away from the piano: each note is named on a button, so the microphone is never opened. */
export function Naming({ title, clef, exercise, careful, onTime, onDone, onExit }: Props) {
  const { steps, key } = exercise
  const data = useData()
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<Omit<Outcome, 'step'>[]>([])
  /** Wrong answers to the current note. */
  const [wrongs, setWrongs] = useState<Note[]>([])
  const [revealed, setRevealed] = useState(false)
  const [idle, setIdle] = useState(false)
  const [shown, setShown] = useState(0)
  const latest = useRef({ onTime, onDone })
  latest.current = { onTime, onDone }

  const step = steps[index] as Step | undefined
  const asked = step?.notes[0]
  const wrong = wrongs.at(-1) ?? null
  const hinting = revealed || wrongs.length >= ENOUGH_TRIES
  const choices = useMemo(() => choicesFor(key), [key])

  const references = data.showReferences ? data.references : undefined
  const labels = useMemo(() => (references ? allReferences(clef, key, references) : []), [clef, key, references])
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
    // Straight away, because a phone may stop the page before React gets to it. The next tap carries on.
    const hide = () => {
      if (!document.hidden) return
      end(performance.now())
      setIdle(true)
    }
    const watch = setInterval(() => {
      const ended = practice.current.idle(performance.now())
      if (ended === null) return
      end(ended)
      setIdle(true)
    }, 1000)
    start()
    setLive({
      pending: () => practice.current.pending(performance.now()),
      running: () => practice.current.running,
      flush: () => {
        if (practice.current.running) practice.current.active(performance.now())
        spend()
      },
    })
    document.addEventListener('visibilitychange', hide)
    document.addEventListener('pointerdown', start)
    document.addEventListener('keydown', start)
    return () => {
      clearInterval(watch)
      document.removeEventListener('visibilitychange', hide)
      document.removeEventListener('pointerdown', start)
      document.removeEventListener('keydown', start)
      end(performance.now())
      setLive(null)
    }
  }, [reading, spend])
  // Answering is tapping, so there is no need to ask for a tap.
  useEffect(() => (reading && !idle ? keepAwake(() => {}) : undefined), [reading, idle])

  useEffect(() => {
    if (index < steps.length) return
    const t = setTimeout(() => latest.current.onDone(steps.map((s, i) => ({ step: s, ...results[i] }))), 700)
    return () => clearTimeout(t)
  }, [index, steps, results])

  // Lines of music, as in `Practice`. Let the last green note show before turning the page.
  const box = useRef<HTMLDivElement>(null)
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setSize({ width: Math.floor(e.contentRect.width), height: Math.floor(e.contentRect.height) }))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  const plain = useMemo(() => staffLayout(clef, steps, false).height, [clef, steps])
  const layout = useMemo(() => staffLayout(clef, steps, false, labels), [clef, steps, labels])
  const { perPage, scale } = fit(width, height, {
    plain, units: layout.height, lead: leadIn(key) + (clef === 'grand' ? 28 : 12), extra: references ? REFERENCE_WIDTH : 0,
    column: 44, total: steps.length, together: 1,
  })
  useEffect(() => {
    const t = setTimeout(() => setShown(index), 350)
    return () => clearTimeout(t)
  }, [index])
  const start = Math.floor(Math.min(shown, steps.length - 1) / perPage) * perPage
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
  const cares = useMemo(() => careful && visible.map((_, i) => !!careful[start + i]), [careful, visible, start])

  const message = !asked ? 'Done'
    : idle ? 'Paused. Tap to carry on.'
    : hinting ? `This is ${fullName(asked)}. Tap ${pitchName(asked)}.`
    : wrong ? hintFor(asked, wrong)
    : `${careful?.[index] ? 'Take care. ' : ''}Name the highlighted note`
  return (
    <main className="practice">
      <header className="bar">
        <button className="quiet" onClick={onExit} aria-label="Lessons" title="Lessons">←</button>
        <h1>{title}</h1>
        <span className="end">
          <span className="count">{Math.min(index + 1, steps.length)} / {steps.length}</span>
          <Timer />
        </span>
      </header>
      <progress value={index} max={steps.length} aria-label="Lesson progress" />

      <div className="sheet" ref={box}>
        {width > 0 && height > 0 && (
          <Staff clef={clef} music={key} steps={visible} marks={marks} careful={cares} wrong={hinting ? null : wrong} layout={layout} width={width}
            references={references} scale={scale} label={`Music staff, item ${Math.min(index + 1, steps.length)} of ${steps.length}`} />
        )}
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
        <button className="tool brief" aria-pressed={data.showReferences} aria-label="Reference notes" title="Label a few notes on the staff to count from"
          onClick={() => update({ showReferences: !data.showReferences })}><ReferenceIcon /></button>
        <button className="tool" aria-label="Skip" title="Skip" onClick={() => advance(true)} disabled={!step}><SkipIcon /><span>Skip</span></button>
      </div>
    </main>
  )
}
