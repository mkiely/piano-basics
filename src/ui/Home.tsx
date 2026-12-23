import { useMemo } from 'react'
import { groups, lessons, sample, type Group } from '../music/lessons.ts'
import { pianoRange } from '../piano.ts'
import { useData } from '../store.ts'
import { Preview } from './Preview.tsx'
import { ThemeSelect } from './ThemeSelect.tsx'
import { useBackup } from './useBackup.ts'

export function Home({ onPick, onSettings }: { onPick: (g: Group) => void; onSettings: () => void }) {
  const { low, high } = pianoRange(useData())
  const backup = useBackup()
  const items = useMemo(() => groups.map((group) => {
    const all = lessons.filter((l) => l.group === group.id)
    const playable = all.flatMap((lesson) => {
      const exercise = sample(lesson, { low, high })
      return exercise ? [{ clef: lesson.clef, exercise }] : []
    })
    return { group, total: all.length, fitting: playable.length, preview: playable.at(0) }
  }), [low, high])
  return (
    <main>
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
      <ul className="list">
        {items.map(({ group, total, fitting, preview }) => (
          <li key={group.id}>
            {/* Always opens, even if nothing fits the piano: the group page gives the reasons. */}
            <button className="lesson" onClick={() => onPick(group)}>
              {preview && <Preview clef={preview.clef} exercise={preview.exercise} />}
              <span className="text">
                <strong>{group.name}</strong>
                <span>{group.blurb}</span>
                <span>{fitting < total ? `${fitting} of ${total} lessons fit your piano` : `${total} lessons`}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
