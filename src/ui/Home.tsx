import { useMemo } from 'react'
import { groups, lessons, sample, type Group } from '../music/lessons.ts'
import { topics } from '../music/topics.ts'
import { pianoRange } from '../piano.ts'
import { savingPaused, switchProfile, useData, useProfiles } from '../store.ts'
import { minutesLeft, useTimer } from '../timer.ts'
import { Card } from './Card.tsx'
import { Preview } from './Preview.tsx'
import { ThemeSelect } from './ThemeSelect.tsx'
import { useBackup } from './useBackup.ts'

export function Home({ onPick, onTheory, onTime, onSettings }: { onPick: (g: Group) => void; onTheory: () => void; onTime: () => void; onSettings: () => void }) {
  const { low, high } = pianoRange(useData())
  const backup = useBackup()
  const { profiles, current } = useProfiles()
  const timer = useTimer(current)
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
          {profiles.length > 1 && (
            <label className="who">Playing as
              <select value={current} onChange={(e) => switchProfile(e.target.value)} disabled={savingPaused()}>
                {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="tools">
          <ThemeSelect />
          <button className={backup.due ? 'primary' : undefined} onClick={backup.save} disabled={backup.paused}>Back up</button>
          <button onClick={onTime}>{!timer ? 'Practice time' : minutesLeft(timer) ? `Timer: ${minutesLeft(timer)} min left` : "Timer: time's up"}</button>
          <button onClick={onSettings}>Settings</button>
          <p role="status">{backup.due ?? backup.status}</p>
        </div>
      </header>
      <ul className="list">
        {items.map(({ group, total, fitting, preview }) => (
          // Always opens, even if nothing fits the piano: the group page gives the reasons.
          <Card key={group.id} name={group.name} onPick={() => onPick(group)}
            preview={preview && <Preview clef={preview.clef} exercise={preview.exercise} />}>
            <span>{group.blurb}</span>
            <span>{fitting < total ? `${fitting} of ${total} lessons fit your piano` : `${total} lessons`}</span>
          </Card>
        ))}
        <Card name="Theory" onPick={onTheory} preview={<span className="preview letters" aria-hidden="true">A B C D</span>}>
          <span>To read or print, away from the piano</span>
          <span>{topics.length} pages</span>
        </Card>
      </ul>
    </main>
  )
}
