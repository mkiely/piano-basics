import { Fragment } from 'react'
import { groups, lessons } from '../music/lessons.ts'
import { keyTitle } from '../music/signatures.ts'
import { daysThisWeek, duration, GOALS, spansFor, sumSpans, towardsGoal, type Spans } from '../practice-time.ts'
import { dayReport, type DayReport } from '../progress.ts'
import { update, useData, useProfiles } from '../store.ts'
import { plural } from '../words.ts'
import { Header } from './Header.tsx'

/** All the rhythms to tap count as one. */
const RHYTHM = { id: 'rhythm', name: 'Tapping rhythms' }
/** So does all the music players bring in. */
const PIECES = { id: 'pieces', name: 'Your music' }

/** Practice so far: this week beside the goal, what today covered, and where the time went. */
export function Time({ onExit }: { onExit: () => void }) {
  const data = useData()
  const { profiles, current } = useProfiles()
  const now = new Date()
  const known = new Set([...lessons.map((l) => l.id), RHYTHM.id, PIECES.id])
  const rows = [
    ...groups.map(({ id, name }) => ({ name, items: lessons.filter((l) => l.group === id) })),
    { name: 'Rhythm', items: [RHYTHM] },
    { name: 'Your music', items: [PIECES] },
    // Kept from lessons that a later version took out.
    { name: 'Other', items: Object.keys(data.practised).filter((id) => !known.has(id)).map((id) => ({ id, name: id })) },
  ].map(({ name, items }) => {
    const each = items.map((l) => ({ ...l, spans: spansFor(l.id, data, now) })).filter((l) => l.spans.all > 0)
    return { name, each, spans: sumSpans(each.map((l) => l.spans)) }
  }).filter((g) => g.each.length)
  const total = sumSpans(rows.map((g) => g.spans))
  const today = dayReport(data, now)
  const goal = data.weeklyGoal
  const practisedOn = daysThisWeek(data.days, now)
  const onDays = practisedOn > 0 ? `, on ${plural(practisedOn, 'day')}` : ''
  return (
    <main className="progress">
      <Header cut title={`Practice time${profiles.length > 1 ? `: ${profiles.find((p) => p.id === current)!.name}` : ''}`} back="Home" onExit={onExit} />
      <section>
        <h2>This week</h2>
        <label className="row">
          <span>Weekly goal<small>{!goal ? 'Pick how long you would like to practise each week.'
            : total.week >= goal * 60_000 ? `Reached: ${duration(total.week)} this week${onDays}.` : `${towardsGoal(total.week, goal)} so far${onDays}.`}</small></span>
          <select value={goal} onChange={(e) => update({ weeklyGoal: Number(e.target.value) })}>
            {GOALS.map((g) => <option key={g} value={g}>{g ? duration(g * 60_000) : 'No goal'}</option>)}
          </select>
        </label>
        {goal > 0 && <progress value={Math.min(total.week / 60_000, goal)} max={goal} aria-label="Practice this week towards your goal" />}
      </section>
      {today.length > 0 && (
        <section>
          <h2>Today</h2>
          <ul className="repeats">{today.map((r) => <li key={r.id}><strong>{[...lessons, RHYTHM, PIECES].find((l) => l.id === r.id)?.name ?? r.id}</strong> {describeDay(r)}</li>)}</ul>
        </section>
      )}
      <section>
        <h2>Time practised</h2>
        {rows.length ? (
          <table className="times">
            <thead><tr><th>Lesson</th><th>Today</th><th>This week</th><th>In all</th></tr></thead>
            <tbody>
              <Row name="All lessons" spans={total} group />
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

function describeDay({ id, ms, runs, best, beaten, key }: DayReport) {
  // Rhythms have no scores yet.
  if (id === RHYTHM.id || id === PIECES.id) return duration(ms)
  const time = ms > 0 ? `${duration(ms)}, ` : ''
  // Runs left early, or with the keys showing.
  if (best === null) return `${time}no finished runs that count`
  const score = `${time}${plural(runs, 'run')}, best ${best}%${key ? ` in ${keyTitle(key)}` : ''}`
  return beaten === null ? score : `${score}: up from ${beaten}%, a new best`
}

const Row = ({ name, spans, group }: { name: string; spans: Spans; group?: boolean }) => (
  <tr className={group ? 'group' : undefined}><th scope="row">{name}</th><td>{duration(spans.today)}</td><td>{duration(spans.week)}</td><td>{duration(spans.all)}</td></tr>
)
