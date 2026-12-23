import { memo, useMemo } from 'react'
import { lessons, type Lesson } from '../music/lessons.ts'
import { fromMidi, fullName } from '../music/theory.ts'
import { pianoRange } from '../piano.ts'
import { useData } from '../store.ts'
import { Staff, staffLayout } from './Staff.tsx'
import { ThemeSelect } from './ThemeSelect.tsx'
import { useBackup } from './useBackup.ts'

const groups = [...new Set(lessons.map((l) => l.group))]

export function Home({ onPick, onSettings }: { onPick: (l: Lesson) => void; onSettings: () => void }) {
  const data = useData()
  const scores = data.lessons
  const { low, high } = pianoRange(data)
  const backup = useBackup()
  return (
    <main className="home">
      <header className="top">
        <div>
          <h1>Piano Basics</h1>
          <p>Pick a lesson and play it on your piano. The music waits until you get each note right.</p>
        </div>
        <div className="tools">
          <ThemeSelect />
          <button className={backup.due ? 'primary' : undefined} onClick={backup.save} disabled={backup.paused}>Back up</button>
          <button onClick={onSettings}>Settings</button>
          <p role="status">{backup.due ?? backup.status}</p>
        </div>
      </header>
      {groups.map((group) => (
        <section key={group}>
          <h2>{group}</h2>
          <ul>
            {lessons.filter((l) => l.group === group).map((l) => (
              <LessonButton key={l.id} lesson={l} low={low} high={high} best={scores[l.id]?.best} onPick={onPick} />
            ))}
          </ul>
        </section>
      ))}
    </main>
  )
}

interface ButtonProps { lesson: Lesson; low: number; high: number; best?: number; onPick: (l: Lesson) => void }

const LessonButton = memo(function LessonButton({ lesson, low, high, best, onPick }: ButtonProps) {
  const preview = useMemo(() => {
    let seed = [...lesson.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7)
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const e = lesson.generate({ random, length: 10, weight: () => 0, range: { low, high } })
    if (!e) return null
    const steps = e.steps.slice(0, 3)
    return { key: e.key, steps, layout: staffLayout(lesson.clef, steps, false) }
  }, [lesson, low, high])
  return (
    <li>
      <button className="lesson" onClick={() => onPick(lesson)} disabled={!preview}>
        {preview && (
          <span className="preview" aria-hidden="true">
            <Staff clef={lesson.clef} music={preview.key} steps={preview.steps} layout={preview.layout} scale={lesson.clef === 'grand' ? 0.52 : 0.75} />
          </span>
        )}
        <span className="text">
          <strong>{lesson.name}</strong>
          <span>{preview ? lesson.blurb : `Needs keys beyond your piano's ${fullName(fromMidi(low))} to ${fullName(fromMidi(high))}`}</span>
          {best !== undefined && <span className="score">Best {best}%</span>}
        </span>
      </button>
    </li>
  )
})
