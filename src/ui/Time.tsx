import { Fragment } from 'react'
import { groups, lessons } from '../music/lessons.ts'
import { duration, spansFor, sumSpans, type Spans } from '../practice-time.ts'
import { useData, useProfiles } from '../store.ts'
import { minutesLeft, startTimer, stopTimer, TIMER_CHOICES, useTimer } from '../timer.ts'

/** Setting a time to practise, and where the time so far went. */
export function Time({ onExit }: { onExit: () => void }) {
  const data = useData()
  const { profiles, current } = useProfiles()
  const timer = useTimer(current)
  const left = timer && minutesLeft(timer)
  const now = new Date()
  const known = new Set(lessons.map((l) => l.id))
  const rows = [
    ...groups.map(({ id, name }) => ({ name, items: lessons.filter((l) => l.group === id) })),
    // Kept from lessons that a later version took out.
    { name: 'Other', items: Object.keys(data.practised).filter((id) => !known.has(id)).map((id) => ({ id, name: id })) },
  ].map(({ name, items }) => {
    const each = items.map((l) => ({ ...l, spans: spansFor(l.id, data, now) })).filter((l) => l.spans.all > 0)
    return { name, each, spans: sumSpans(each.map((l) => l.spans)) }
  }).filter((g) => g.each.length)
  return (
    <main className="progress">
      <header className="bar">
        <button className="quiet" onClick={onExit}>← Home</button>
        <h1>Practice time{profiles.length > 1 && `: ${profiles.find((p) => p.id === current)!.name}`}</h1>
        <span />
      </header>
      <section>
        <h2>Timer</h2>
        {timer ? (
          <>
            <p role="status">{left ? `${left} of ${timer.minutes} minutes left. Pick any lesson: the time carries on from one to the next.` : `Your ${timer.minutes} minutes are up.`}</p>
            <div className="actions start"><button onClick={stopTimer}>{left ? 'Stop timer' : 'Clear timer'}</button></div>
          </>
        ) : (
          <>
            <p>Choose how long to practise. The time left shows quietly during lessons, and nothing is cut off at the end.</p>
            <div className="actions start">{TIMER_CHOICES.map((m) => <button key={m} onClick={() => startTimer(current, m)}>{m} min</button>)}</div>
          </>
        )}
      </section>
      <section>
        <h2>Time practised</h2>
        {rows.length ? (
          <table className="times">
            <thead><tr><th>Lesson</th><th>Today</th><th>This week</th><th>In all</th></tr></thead>
            <tbody>
              <Row name="All lessons" spans={sumSpans(rows.map((g) => g.spans))} group />
              {rows.map((g) => (
                <Fragment key={g.name}>
                  <Row name={g.name} spans={g.spans} group />
                  {g.each.map((l) => <Row key={l.id} name={l.name} spans={l.spans} />)}
                </Fragment>
              ))}
            </tbody>
          </table>
        ) : <p>Nothing yet. Time counts by itself while a lesson is listening to you, with or without a timer.</p>}
        <p className="tip">Counting pauses after a minute with nothing played, and starts again with your next note. Weeks start on Monday.</p>
      </section>
    </main>
  )
}

const Row = ({ name, spans, group }: { name: string; spans: Spans; group?: boolean }) => (
  <tr className={group ? 'group' : undefined}><th scope="row">{name}</th><td>{duration(spans.today)}</td><td>{duration(spans.week)}</td><td>{duration(spans.all)}</td></tr>
)
