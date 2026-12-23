import { useMemo } from 'react'
import { lessons, sample, type Group as LessonGroup, type Lesson } from '../music/lessons.ts'
import { fromMidi, fullName } from '../music/theory.ts'
import { pianoRange } from '../piano.ts'
import { useData } from '../store.ts'
import { Card } from './Card.tsx'
import { Preview } from './Preview.tsx'

/** The lessons of one group. */
export function Group({ group, onPick, onProgress, onExit }: { group: LessonGroup; onPick: (l: Lesson) => void; onProgress: (l: Lesson) => void; onExit: () => void }) {
  const data = useData()
  const { low, high } = pianoRange(data)
  const items = useMemo(
    () => lessons.filter((l) => l.group === group.id).map((lesson) => ({ lesson, exercise: sample(lesson, { low, high }) })),
    [group, low, high],
  )
  return (
    <main>
      <header className="bar">
        <button className="quiet" onClick={onExit}>← Home</button>
        <h1>{group.name}</h1>
        <span />
      </header>
      <ul className="list">
        {items.map(({ lesson, exercise }) => {
          const best = data.lessons[lesson.id]?.best
          return (
            <Card key={lesson.id} name={lesson.name} disabled={!exercise} onPick={() => onPick(lesson)}
              more={best !== undefined && <button className="more" onClick={() => onProgress(lesson)} aria-label={`Progress in ${lesson.name}`}>Progress</button>}
              preview={exercise && <Preview clef={lesson.clef} exercise={exercise} />}>
              <span>{exercise ? lesson.blurb : `Needs keys beyond your piano's ${fullName(fromMidi(low))} to ${fullName(fromMidi(high))}`}</span>
              {best !== undefined && <span className="score">Best {best}%</span>}
            </Card>
          )
        })}
      </ul>
    </main>
  )
}
