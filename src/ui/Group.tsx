import { useMemo } from 'react'
import { canScroll, lessons, sample, type Group as LessonGroup, type Lesson } from '../music/lessons.ts'
import { RHYTHMS, type Rhythm } from '../music/pace.ts'
import { keyTitle, SIGHT_KEYS, signatureTitle } from '../music/signatures.ts'
import { fromMidi, fullName } from '../music/theory.ts'
import type { Data } from '../data.ts'
import { pianoRange } from '../piano.ts'
import { update, useData } from '../store.ts'
import { Card } from './Card.tsx'
import { Choice } from './Choice.tsx'
import { Header } from './Header.tsx'
import { Preview } from './Preview.tsx'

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
  const scrolls = items.some((i) => canScroll(i.lesson))
  const keyed = items.some((i) => i.lesson.keyed)
  return (
    <main>
      <Header title={group.name} back="Home" onExit={onExit} />
      {keyed && (
        <Choice label="Key" value={sightKey} onChange={(v) => update({ sightKey: v as Data['sightKey'] })}>
          <option value="any">Surprise me</option>
          {SIGHT_KEYS.map((k) => <option key={k} value={k}>{keyTitle(k)} ({signatureTitle(k)})</option>)}
        </Choice>
      )}
      {scrolls && (
        <Choice label="Notes" value={data.scrolling ? 'scroll' : 'wait'} onChange={(v) => update({ scrolling: v === 'scroll' })}>
          <option value="wait">Wait for me</option>
          <option value="scroll">Scroll at a tempo</option>
        </Choice>
      )}
      {keyed && scrolls && !data.scrolling && (
        <Choice label="Read ahead" value={data.readAhead ? 'hide' : 'off'} onChange={(v) => update({ readAhead: v === 'hide' })}>
          <option value="off">Off</option>
          <option value="hide">Hide the current note</option>
        </Choice>
      )}
      {scrolls && data.scrolling && (
        <Choice label="Rhythm" value={data.rhythm} onChange={(v) => update({ rhythm: v as Rhythm })}>
          {Object.entries(RHYTHMS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </Choice>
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
