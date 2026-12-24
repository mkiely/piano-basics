import { useState } from 'react'
import { afterTest, grade, lessonOf, levels, levelState, makeTest, PASS, READY, type Grade, type Level } from '../music/path.ts'
import type { Lesson } from '../music/lessons.ts'
import { pianoRange } from '../piano.ts'
import { seconds, typicalTime, unitOf, type Outcome } from '../progress.ts'
import { getData, keepStorage, recordRun, update } from '../store.ts'
import { Practice } from './Practice.tsx'
import { Timer } from './Timer.tsx'

interface Props { level: Level; onTime: (lesson: Lesson, ms: number) => void;
  /** Called at the end. Gives the length of a practice timer that has run out. */
  takeTimeUp: () => number | null
  onLesson: (l: Lesson) => void
  onLevel: (l: Level) => void
  onExit: () => void }

/** A level's test: a row of short sections, each played like a lesson but without help. Leaving early saves nothing about the test. */
export function Test({ level, onTime, takeTimeUp, onLesson, onLevel, onExit }: Props) {
  // Worked out once: the result changes what the level allows, and must not take the score off the screen.
  const [sections] = useState(() => {
    const data = getData()
    const range = pianoRange(data)
    return levelState(level, data, range).test === 'waiting' ? [] : makeTest(level, range, Math.random)
  })
  const [played, setPlayed] = useState<Outcome[][]>([])
  const [end, setEnd] = useState<{ result: Grade; timeUp: number | null } | null>(null)
  const title = `Level ${level.id} test`
  if (end) return <TestResults title={title} level={level} played={played} {...end} onLesson={onLesson} onLevel={onLevel} onExit={onExit} />

  const section = sections.at(played.length)
  if (!section)
    return (
      <main className="results">
        <header className="bar"><span /><h1>{title}</h1><span className="end"><Timer /></span></header>
        <p>This test isn't open yet. The level's page says what to play first.</p>
        <div className="actions"><button className="primary" onClick={onExit}>Back to the level</button></div>
      </main>
    )
  const { lesson, exercise } = section
  const steps = sections.map((s) => s.exercise.steps.length)
  return (
    <Practice key={played.length} title={`${title}: ${lesson.name}`} clef={lesson.clef} exercise={exercise} byEar={lesson.byEar} onTime={(ms) => onTime(lesson, ms)} onExit={onExit}
      test={{
        intro: `Part ${played.length + 1} of ${sections.length}: ${lesson.name}.`, before: steps.slice(0, played.length).reduce((a, b) => a + b, 0), total: steps.reduce((a, b) => a + b, 0),
        ringing: played.at(-1)?.at(-1)?.step.notes ?? [],
      }}
      onDone={(outcomes) => {
        // Mistakes count towards the ones to practise, but a section is too short to compare with whole runs.
        recordRun(lesson, outcomes, false)
        const all = [...played, outcomes]
        setPlayed(all)
        if (all.length < sections.length) return
        const result = grade(all.map((outcomes, i) => ({ id: sections[i].lesson.id, outcomes })))
        const { tests } = getData()
        update({ tests: { ...tests, [level.id]: afterTest(tests[level.id], result, Date.now()) } })
        keepStorage()
        setEnd({ result, timeUp: takeTimeUp() })
      }} />
  )
}

interface ResultsProps { title: string; level: Level; played: Outcome[][]; result: Grade; timeUp: number | null
  onLesson: (l: Lesson) => void; onLevel: (l: Level) => void; onExit: () => void }

function TestResults({ title, level, played, result, timeUp, onLesson, onLevel, onExit }: ResultsProps) {
  const next = levels.find((l) => l.id === level.id + 1)
  const weak = result.weak.map(lessonOf)
  return (
    <main className="results">
      <header className="bar"><span /><h1>{title}</h1><span className="end"><Timer /></span></header>
      {timeUp !== null && <p className="time-up" role="status">Your {timeUp} minutes of practice are done.</p>}
      <p className="big">{result.percent}% <small>right first time</small></p>
      <p className="note" role="status">{result.passed ? `Passed. ${next ? `Level ${next.id}, ${next.name}, is open.` : 'That was the last level.'}`
        : `Not passed this time. It takes ${PASS.overall}% overall and ${PASS.section}% in each part. One run with ${READY.percent}% in ${weak.length > 1 ? 'each lesson marked below' : weak[0].name} opens the test again.`}</p>
      <table className="parts">
        <thead><tr><th>Part</th><th>Right first time</th><th>Typical time</th></tr></thead>
        <tbody>
          {result.sections.map((s, i) => {
            const time = typicalTime(played[i])
            return (
              <tr key={s.id} data-weak={s.weak}>
                <th scope="row">{lessonOf(s.id).name}{s.weak && ' (practise this)'}</th><td>{s.percent}%</td>
                <td>{time === null ? '–' : `${seconds(time)} to the next ${unitOf(played[i].map((o) => o.step))}`}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="tip">Time is only for your interest. It doesn't affect the result.</p>
      <div className="actions">
        {result.passed ? next && <button className="primary" onClick={() => onLevel(next)}>Go to level {next.id}</button>
          : <button className="primary" onClick={() => onLesson(weak[0])}>Practise {weak[0].name}</button>}
        <button onClick={onExit}>Back to level {level.id}</button>
      </div>
    </main>
  )
}
