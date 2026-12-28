import { useMemo } from 'react'
import { canReadAhead, canScroll, keysOf, lessons, sample, type Group as LessonGroup, type Lesson } from '../music/lessons.ts'
import { RHYTHMS, type Rhythm } from '../music/pace.ts'
import { keyTitle, signatureTitle } from '../music/signatures.ts'
import { fromMidi, fullName } from '../music/theory.ts'
import type { Data } from '../data.ts'
import { pianoRange } from '../piano.ts'
import { update, useData } from '../store.ts'
import { Card } from './Card.tsx'
import { ButtonChoice, Choice } from './Choice.tsx'
import { Header } from './Header.tsx'
import { ChartIcon } from './icons.tsx'
import { Preview } from './Preview.tsx'

/** The lessons of one group. */
export function Group({ group, onPick, onProgress, onExit }: { group: LessonGroup; onPick: (l: Lesson) => void; onProgress: (l: Lesson) => void; onExit: () => void }) {
  const data = useData()
  const { low, high } = pianoRange(data)
  // One choice for every group, but the drills have only a few of the keys.
  const keys = [...new Set(lessons.filter((l) => l.group === group.id && l.keyed).flatMap(keysOf))]
  const key = keys.find((k) => k === data.sightKey)
  const items = useMemo(
    () => lessons.filter((l) => l.group === group.id).map((lesson) => ({ lesson, exercise: sample(lesson, { low, high }, key) })),
    [group, low, high, key],
  )
  const scrolls = items.some((i) => canScroll(i.lesson))
  const readsAhead = items.some((i) => canReadAhead(i.lesson))
  return (
    <main>
      <Header title={group.name} back="Home" onExit={onExit} />
      {(keys.length > 0 || scrolls) && <div className="choices">
        {keys.length > 0 && (
          <Choice label="Key" value={key ?? 'any'} onChange={(v) => update({ sightKey: v as Data['sightKey'] })}>
            <option value="any">Surprise me</option>
            {keys.map((k) => <option key={k} value={k}>{keyTitle(k)} ({signatureTitle(k)})</option>)}
          </Choice>
        )}
        {scrolls && (
          <ButtonChoice label="Notes" value={data.scrolling ? 'scroll' : 'wait'} options={[['wait', 'Wait for me'], ['scroll', 'Scroll at a tempo']]}
            onChange={(v) => update({ scrolling: v === 'scroll' })} />
        )}
        {readsAhead && scrolls && !data.scrolling && (
          <label className="key-choice"><input type="checkbox" checked={data.readAhead} onChange={(e) => update({ readAhead: e.target.checked })} />Read ahead (hides the current note)</label>
        )}
        {scrolls && data.scrolling && (
          <ButtonChoice label="Rhythm" value={data.rhythm} options={Object.entries(RHYTHMS) as [Rhythm, string][]} onChange={(rhythm) => update({ rhythm })} />
        )}
      </div>}
      <ul className="list">
        {items.map(({ lesson, exercise }) => {
          const best = data.lessons[lesson.id]?.best
          return (
            <Card key={lesson.id} name={lesson.name} disabled={!exercise} onPick={() => onPick(lesson)}
              more={best !== undefined && <button className="icon more" onClick={() => onProgress(lesson)} aria-label={`Progress in ${lesson.name}`} title="Progress"><ChartIcon /></button>}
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
