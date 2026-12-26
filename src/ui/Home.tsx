import { useMemo } from 'react'
import { groups, lessons, sample, type Group } from '../music/lessons.ts'
import { nextStep } from '../music/path.ts'
import { rhythmKinds } from '../music/tapping.ts'
import { topics } from '../music/topics.ts'
import { pianoRange } from '../piano.ts'
import { savingPaused, switchProfile, useData, useProfiles, useShouldAskName } from '../store.ts'
import { plural } from '../words.ts'
import { Card } from './Card.tsx'
import { Preview } from './Preview.tsx'
import { DiskIcon, GearIcon, PersonIcon } from './icons.tsx'
import { ThemeMenu } from './ThemeMenu.tsx'
import { Timer } from './Timer.tsx'
import { useBackup } from './useBackup.ts'
import { Welcome } from './Welcome.tsx'

export function Home({ onPick, onPath, onRhythm, onPieces, onTheory, onSettings }: { onPick: (g: Group) => void; onPath: () => void; onRhythm: () => void; onPieces: () => void; onTheory: () => void; onSettings: () => void }) {
  const data = useData()
  const { low, high } = pianoRange(data)
  const backup = useBackup()
  const { profiles, current } = useProfiles()
  const askName = useShouldAskName()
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
      {askName && <Welcome />}
      <header className="top">
        <h1>Piano Basics</h1>
        <div className="tools">
          {profiles.length > 1 && (
            <label className="who" title="Playing as"><PersonIcon />
              <select aria-label="Playing as" value={current} onChange={(e) => switchProfile(e.target.value)} disabled={savingPaused()}>
                {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          )}
          <Timer />
          <ThemeMenu />
          <button className={backup.due ? 'icon primary' : 'icon'} onClick={backup.save} disabled={backup.paused} aria-label="Back up" title="Back up"><DiskIcon /></button>
          <button className="icon" onClick={onSettings} aria-label="Settings" title="Settings"><GearIcon /></button>
        </div>
        <p>Pick a lesson and play it on your piano. The music waits until you get each note right.</p>
        <p role="status">{backup.due ?? backup.status}</p>
      </header>
      <ul className="list">
        <Card name="Learning path" onPick={onPath} preview={<span className="preview letters" aria-hidden="true">1 2 3 4</span>}>
          <span>Lessons in order, with a test for each level</span>
          <span>{nextStep(data, { low, high })}</span>
        </Card>
        {items.map(({ group, total, fitting, preview }) => (
          // Always opens, even if nothing fits the piano: the group page gives the reasons.
          <Card key={group.id} name={group.name} onPick={() => onPick(group)}
            preview={preview && <Preview clef={preview.clef} exercise={preview.exercise} />}>
            <span>{group.blurb}</span>
            <span>{fitting < total ? `${fitting} of ${total} lessons fit your piano` : plural(total, 'lesson')}</span>
          </Card>
        ))}
        <Card name="Rhythm" onPick={onRhythm} preview={<span className="preview letters" aria-hidden="true">1 &amp; 2 &amp;</span>}>
          <span>Read a rhythm and tap it on any one key</span>
          <span>{rhythmKinds.length} kinds</span>
        </Card>
        <Card name="Your music" onPick={onPieces} preview={<span className="preview letters" aria-hidden="true">.mxl</span>}>
          <span>Open sheet music from a file and practise it</span>
          <span>MusicXML</span>
        </Card>
        <Card name="Theory" onPick={onTheory} preview={<span className="preview letters" aria-hidden="true">A B C D</span>}>
          <span>To read or print, away from the piano</span>
          <span>{topics.length} pages</span>
        </Card>
      </ul>
    </main>
  )
}
