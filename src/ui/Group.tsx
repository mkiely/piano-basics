import { useMemo } from 'react'
import { lessons, sample, type Group as LessonGroup, type Lesson } from '../music/lessons.ts'
import { RHYTHMS, type Rhythm } from '../music/pace.ts'
import { keyTitle, SIGHT_KEYS, signatureTitle } from '../music/signatures.ts'
import { fromMidi, fullName } from '../music/theory.ts'
import type { Data } from '../data.ts'
import { pianoRange } from '../piano.ts'
import { update, useData } from '../store.ts'
import { Card } from './Card.tsx'
import { Preview } from './Preview.tsx'
import { Timer } from './Timer.tsx'

/** The lessons of one group. */
export function Group({ group, onPick, onProgress, onExit }: { group: LessonGroup; onPick: (l: Lesson) => void; onProgress: (l: Lesson) => void; onExit: () => void }) {
  const data = useData()
  const { low, high } = pianoRange(data)
  const { sightKey } = data
  const key = sightKey === 'any' ? undefined : sightKey
  const items = useMemo(
    () => lessons.filter((l) => l.group === group.id).map((lesson) => ({ lesson, exercise: sample(lesson, { low, high }, key) })),
    [group, low, high, key],
  )
  // What is played by ear can't go by in time.
  const canScroll = items.some((i) => !i.lesson.byEar)
  const keyed = items.some((i) => i.lesson.keyed)
  return (
    <main>
      <header className="bar">
        <button className="quiet" onClick={onExit}>← Home</button>
        <h1>{group.name}</h1>
        <span className="end"><Timer /></span>
      </header>
      {keyed && (
        <label className="key-choice">Key
          <select value={sightKey} onChange={(e) => update({ sightKey: e.target.value as Data['sightKey'] })}>
            <option value="any">Surprise me</option>
            {SIGHT_KEYS.map((k) => <option key={k} value={k}>{keyTitle(k)} ({signatureTitle(k)})</option>)}
          </select>
        </label>
      )}
      {canScroll && (
        <label className="key-choice">Notes
          <select value={data.scrolling ? 'scroll' : 'wait'} onChange={(e) => update({ scrolling: e.target.value === 'scroll' })}>
            <option value="wait">Wait for me</option>
            <option value="scroll">Scroll at a tempo</option>
          </select>
        </label>
      )}
      {keyed && !data.scrolling && (
        <label className="key-choice">Read ahead
          <select value={data.readAhead ? 'hide' : 'off'} onChange={(e) => update({ readAhead: e.target.value === 'hide' })}>
            <option value="off">Off</option>
            <option value="hide">Hide the current note</option>
          </select>
        </label>
      )}
      {canScroll && data.scrolling && (
        <label className="key-choice">Rhythm
          <select value={data.rhythm} onChange={(e) => update({ rhythm: e.target.value as Rhythm })}>
            {Object.entries(RHYTHMS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
      )}
      <ul className="list">
        {items.map(({ lesson, exercise }) => {
          const best = data.lessons[lesson.id]?.best
          return (
            <Card key={lesson.id} name={lesson.name} disabled={!exercise} onPick={() => onPick(lesson)}
              more={best !== undefined && <button className="more" onClick={() => onProgress(lesson)} aria-label={`Progress in ${lesson.name}`}>Progress</button>}
              preview={exercise && <Preview clef={lesson.clef} exercise={exercise} />}>
              <span>{exercise ? lesson.blurb : `${lesson.keyed && key ? `${keyTitle(key)} needs` : 'Needs'} keys beyond your piano's ${fullName(fromMidi(low))} to ${fullName(fromMidi(high))}`}</span>
              {best !== undefined && <span className="score">Best {best}%</span>}
            </Card>
          )
        })}
      </ul>
    </main>
  )
}
