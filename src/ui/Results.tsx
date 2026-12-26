import { useState } from 'react'
import type { Lesson } from '../music/lessons.ts'
import { suggestReference, suggestRemoval } from '../music/references.ts'
import { keyTitle, type KeyName } from '../music/signatures.ts'
import { describeRepeat, describeSignatureMiss, describeTrends, missed, repeated, seconds, signatureMisses, slowest, stepName, typicalTime, unitOf, type Outcome } from '../progress.ts'
import { update, useData } from '../store.ts'
import { Timer } from './Timer.tsx'

interface Props {
  title: string
  lesson: Lesson
  /** The key it was in. */
  music: KeyName
  results: Outcome[]
  guided: boolean
  review: boolean
  /** Each note was hidden when its turn came. */
  readAhead: boolean
  /** The length of a practice timer that has run out. */
  timeUp: number | null
  /** How near the lesson is to ready, when it was played from the learning path. */
  standing?: string
  onAgain: () => void
  onMissed: () => void
  onRepeats: () => void
  onProgress: () => void
  onExit: () => void
}

export function Results({ title, lesson, music, results, guided, review, readAhead, timeUp, standing, onAgain, onMissed, onRepeats, onProgress, onExit }: Props) {
  const data = useData()
  const clean = results.filter((r) => r.clean).length
  const misses = missed(results, lesson.away)
  // A note missed by ear means nothing without the phrase it was in.
  const canRetry = misses.length > 0 && !lesson.byEar
  const slow = lesson.byEar ? [] : slowest(results)
  const time = typicalTime(results)
  const repeats = repeated(data.mistakes, lesson.id)
  const { accuracy, speed } = describeTrends((data.history[lesson.id] ?? []).filter((r) => !lesson.keyed || r.key === music))
  const signature = signatureMisses(results, music)
  const [labelled, setLabelled] = useState('')
  const label = labelled ? null : suggestReference(repeats, data.showReferences, data.references)
  const adds = label && label.chosen !== data.references
  const [answered, setAnswered] = useState('')
  const counted = !guided && !review && !readAhead
  // Never offer to add and remove at once, or praise the reading after a run that doesn't show it.
  const spare = !counted || lesson.byEar || lesson.away || label || labelled || answered ? null : suggestRemoval(lesson.clef, data.streaks, repeated(data.mistakes), data.showReferences, data.references)
  const where = spare?.staff ? ` on the ${spare.staff} staff` : ''
  return (
    <main className="results">
      <header className="bar"><span /><h1>{title}</h1><span className="end"><Timer /></span></header>
      {timeUp !== null && <p className="time-up" role="status">Your {timeUp} minutes of practice are done. <a href="#/time">See what you did today</a></p>}
      <p className="big">{clean} <small>of {results.length} right first time</small></p>
      {time !== null && <p className="pace"><strong>{seconds(time)}</strong> typical time to the next {unitOf(results.map((r) => r.step))}</p>}
      {readAhead ? <p className="note">Notes were hidden so that you read ahead, so this doesn't count towards your best score or progress charts.</p>
        : guided ? <p className="note">The keys were showing, so this doesn't count towards your best score or progress charts.</p>
        : review ? <p className="note">Extra practice doesn't count towards your best score or progress charts.</p>
        : (accuracy || speed) && <p className="note">Lately{lesson.keyed && ` in ${keyTitle(music)}`}: {[accuracy, speed].filter((t) => t !== undefined).map((t, i) => (i ? t[0].toLowerCase() + t.slice(1) : t)).join('; ')}.</p>}
      {standing && <p className="standing">On the learning path: {standing[0].toLowerCase() + standing.slice(1)}</p>}
      {misses.length > 0 && (
        <section>
          <h2>To review</h2>
          {signature.map((s) => <p key={s.name}>{describeSignatureMiss(s)}</p>)}
          <ul className="missed">{misses.map((m) => <li key={m.name}><strong>{m.name}</strong> {m.detail}</li>)}</ul>
        </section>
      )}
      {repeats.length > 0 && (
        <section>
          <h2>Keeps happening</h2>
          <ul className="missed">{repeats.slice(0, 5).map((r) => <li key={r.key}>{describeRepeat(r)}</li>)}</ul>
          <button onClick={onRepeats}>Practise repeated mistakes</button>
          {label && (
            <div className="offer">
              <p>{adds
                ? `You often miss ${label.missed}. Label ${label.from}${label.replaced.length ? ` instead of ${label.replaced.join(' and ')}` : ''} on the staff to count from?`
                : `You often miss ${label.missed}. Show reference notes, so you can count from ${label.from}?`}</p>
              <button onClick={() => {
                update({ references: label.chosen, showReferences: true })
                setLabelled(`${label.from} will be labelled in your lessons. You can change the labels in Settings.`)
              }}>{adds ? `Label ${label.from}` : 'Show reference notes'}</button>
            </div>
          )}
          <p className="offer" role="status">{labelled}</p>
        </section>
      )}
      {spare && (
        <section>
          <h2>Reference notes</h2>
          <p>You read the notes around {spare.label}{where} well now. Try without its label?</p>
          <div className="actions">
            <button onClick={() => {
              update(spare.change)
              setAnswered('references' in spare.change ? `${spare.label} is no longer labelled${where}. You can put it back in Settings.`
                : 'That was the last label, so reference notes are off. You can turn them on again in Settings.')
            }}>Remove the {spare.label} label</button>
            <button onClick={() => {
              // Asking again takes as many good runs as the first time.
              update({ streaks: {} })
              setAnswered(`${spare.label} stays labelled.`)
            }}>Keep it</button>
          </div>
        </section>
      )}
      <p className="offer" role="status">{answered}</p>
      {slow.length > 0 && (
        <section>
          <h2>Slowest changes</h2>
          <ul className="missed">{slow.map((s, i) => <li key={i}><strong>{stepName(s.from)} → {stepName(s.to)}</strong> {seconds(s.ms)}</li>)}</ul>
        </section>
      )}
      <div className="actions">
        {canRetry && <button className="primary" onClick={onMissed}>Practise these misses</button>}
        <button className={canRetry ? undefined : 'primary'} onClick={onAgain}>{review ? 'Play the lesson' : 'Play again'}</button>
        <button onClick={onProgress}>{counted ? 'See progress' : 'Progress'}</button>
        <button onClick={onExit}>{standing ? 'Back to the path' : 'More lessons'}</button>
      </div>
    </main>
  )
}
