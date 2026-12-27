/** What the pages after a lesson share. */
import type { ReactNode } from 'react'
import { inTime, seconds, typicalLate, typicalTime, unitOf, type Missed, type Outcome } from '../progress.ts'

/** Shown once, when a practice timer has run out. `minutes` is its length, or null. */
export const TimeUp = ({ minutes }: { minutes: number | null }) =>
  minutes !== null && <p className="time-up" role="status">Your {minutes} minutes of practice are done. <a href="#/time">See what you did today</a></p>

export function Score({ results }: { results: Outcome[] }) {
  const kept = inTime(results)
  // In time, the tempo decides how long a change takes. Only the late ones show the player looking for a note.
  const time = kept ? typicalLate(results) : typicalTime(results)
  const unit = unitOf(results.map((r) => r.step))
  return (
    <>
      <p className="big">{results.filter((r) => r.clean).length} <small>of {results.length} right first time</small></p>
      {kept && <p className="pace"><strong>{kept.kept} of {kept.of}</strong> in time at {kept.tempo ? `${kept.tempo} beats per minute` : 'the tempos you set'}</p>}
      {time !== null && <p className="pace"><strong>{seconds(time)}</strong> {kept ? `typical time to find the next ${unit} when late` : `typical time to the next ${unit}`}</p>}
    </>
  )
}

/** What was missed, after anything to say about it. */
export const ToReview = ({ misses, children }: { misses: Missed[]; children?: ReactNode }) =>
  misses.length > 0 && (
    <section>
      <h2>To review</h2>
      {children}
      <ul className="missed">{misses.map((m) => <li key={m.name}><strong>{m.name}</strong> {m.detail}</li>)}</ul>
    </section>
  )
