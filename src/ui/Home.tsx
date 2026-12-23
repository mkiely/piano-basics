import { memo, useMemo } from 'react'
import { lessons, type Lesson } from '../music/lessons.ts'
import { useData } from '../store.ts'
import { Staff, staffLayout } from './Staff.tsx'
import { ThemeSelect } from './ThemeSelect.tsx'
import { useBackup } from './useBackup.ts'

const groups = [...new Set(lessons.map((l) => l.group))]

export function Home({ onPick, onSettings }: { onPick: (l: Lesson) => void; onSettings: () => void }) {
  const { lessons: scores } = useData()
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
              <li key={l.id}>
                <button className="lesson" onClick={() => onPick(l)}>
                  <Preview lesson={l} />
                  <span className="text">
                    <strong>{l.name}</strong>
                    <span>{l.blurb}</span>
                    {scores[l.id] && <span className="score">Best {scores[l.id].best}%</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  )
}

const Preview = memo(function Preview({ lesson }: { lesson: Lesson }) {
  const exercise = useMemo(() => {
    let seed = [...lesson.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7)
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const e = lesson.generate({ random, length: 10, weight: () => 0 })
    const steps = e.steps.slice(0, 3)
    return { ...e, steps, layout: staffLayout(lesson.clef, steps, false) }
  }, [lesson])
  return (
    <span className="preview" aria-hidden="true">
      <Staff clef={lesson.clef} music={exercise.key} steps={exercise.steps} layout={exercise.layout} scale={lesson.clef === 'grand' ? 0.52 : 0.75} />
    </span>
  )
})
