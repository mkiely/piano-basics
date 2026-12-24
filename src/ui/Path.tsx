import { useMemo } from 'react'
import { sample, type Lesson } from '../music/lessons.ts'
import { currentLevel, describeStanding, fitsPath, lessonOf, levels, levelState, nextStep, PASS, PATH_KEYS, READY, SECTION, type Level } from '../music/path.ts'
import { topics } from '../music/topics.ts'
import { pianoRange } from '../piano.ts'
import { savingPaused, useData } from '../store.ts'
import { Card } from './Card.tsx'
import { Preview } from './Preview.tsx'
import { Timer } from './Timer.tsx'

/** Every level of the learning path. */
export function Path({ onPick, onExit }: { onPick: (l: Level) => void; onExit: () => void }) {
  const data = useData()
  const range = pianoRange(data)
  const current = currentLevel(data, range)
  return (
    <main>
      <header className="bar">
        <button className="quiet" onClick={onExit}>← Home</button>
        <h1>Learning path</h1>
        <span className="end"><Timer /></span>
      </header>
      <p className="lead">{nextStep(data, range)}. Play each lesson until it is ready, then take the level's test to open the next one. Already know some of this? Take any level's test straight away.</p>
      <p className="lead tip">The path checks the notes you play. It doesn't check rhythm, fingering or touch.</p>
      <ul className="list">
        {levels.map((l) => {
          const { open, passed, lessons, test } = levelState(l, data, range)
          const fitting = lessons.filter((i) => i.fits)
          return (
            <Card key={l.id} name={`${l.id}. ${l.name}`} onPick={() => onPick(l)} current={l === current}>
              <span>{l.blurb}</span>
              <span className={passed ? 'score' : undefined}>
                {test === 'none' ? 'No lessons that fit your piano' : passed ? 'Passed' : !open ? `${fitting.length} lessons, open after level ${l.id - 1}`
                  : `${fitting.filter((i) => i.standing.ready).length} of ${fitting.length} lessons ready`}
              </span>
            </Card>
          )
        })}
      </ul>
    </main>
  )
}

interface LevelProps { level: Level; onLesson: (l: Lesson) => void; onTest: () => void; onPrint: () => void; onExit: () => void }
/** One level: its lessons, its test and what to read. */
export function LevelPage({ level, onLesson, onTest, onPrint, onExit }: LevelProps) {
  const data = useData()
  const { low, high } = pianoRange(data)
  const { open, passed, lessons, test, weak } = levelState(level, data, { low, high })
  const last = data.tests[level.id]
  const samples = useMemo(() => new Map(level.lessons.map((id) => {
    const lesson = lessonOf(id)
    const key = lesson.keyed ? PATH_KEYS.find((k) => sample(lesson, { low, high }, k)) : undefined
    return [id, fitsPath(lesson, { low, high }) ? sample(lesson, { low, high }, key) : null]
  })), [level, low, high])
  return (
    <main>
      <header className="bar">
        <button className="quiet" onClick={onExit}>← Path</button>
        <h1>{level.id}. {level.name}</h1>
        <span className="end"><Timer /></span>
      </header>
      {!open && <p className="lead">These lessons open here once you pass level {level.id - 1}. If you already know them, take the test. They are always open from the home page.</p>}
      <ul className="list">
        {lessons.map(({ lesson, fits, standing }) => {
          const preview = samples.get(lesson.id)
          return (
            <Card key={lesson.id} name={lesson.name} disabled={!fits || (!open && !weak.includes(lesson))} onPick={() => onLesson(lesson)}
              preview={preview && <Preview clef={lesson.clef} exercise={preview} />}>
              <span>{fits ? lesson.blurb : "Needs keys your piano doesn't have, so this level doesn't ask for it"}</span>
              {fits && <span className={standing.ready ? 'score' : undefined}>{describeStanding(standing)}</span>}
            </Card>
          )
        })}
      </ul>
      {test !== 'none' && (
        <section className="level-test">
          <h2>Level {level.id} test</h2>
          {test === 'passed' ? <p>You passed this test. Your latest score is {last.percent}%.</p>
            : test === 'waiting' ? (
              <>
                <p>Your latest score is {last.percent}%. The test opens again after one run with at least {READY.percent}% right first time in each of these:</p>
                <div className="actions start">{weak.map((l) => <button key={l.id} onClick={() => onLesson(l)}>{l.name}</button>)}</div>
              </>
            ) : test === 'ready' ? <p>{last ? "You've practised what was weak last time, so you can try again." : 'Every lesson is ready, so you can take the test.'}</p>
            : <p>{passed ? 'You passed a later level, so you can skip this.' : 'Best taken once every lesson is ready. If you already know this level, take it now.'}</p>}
          {test !== 'waiting' && (
            <>
              <p className="tip">{SECTION} steps from each lesson{level.id > 1 && ', and a few from earlier levels'}. The keys, note names and reference notes stay hidden; chord names show, as in the lessons. To pass, get {PASS.overall}% right first time overall and {PASS.section}% in each part.</p>
              <div className="actions start"><button className={test === 'ready' ? 'primary' : undefined} onClick={onTest} disabled={savingPaused()}>{last ? 'Take the test again' : 'Take the test'}</button></div>
            </>
          )}
        </section>
      )}
      <section className="level-test">
        <h2>To read or print</h2>
        <ul>{topics.filter((t) => level.theory.includes(t.id)).map((t) => <li key={t.id}><a href={`#/theory/${t.id}`}>{t.name}</a> {t.blurb}</li>)}</ul>
        <p>The printed pack has a one-page summary, a worksheet with its answers, and a practice log. It doesn't affect your test.</p>
        <div className="actions start"><button onClick={onPrint}>Worksheet and practice log</button></div>
      </section>
    </main>
  )
}
