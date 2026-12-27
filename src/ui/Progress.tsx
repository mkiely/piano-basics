import { useState } from 'react'
import { sample, type Lesson } from '../music/lessons.ts'
import { keyTitle, type KeyName } from '../music/signatures.ts'
import { pianoRange } from '../piano.ts'
import { atLatestTempo, describeRepeat, describeTrends, median, MOST_RUNS, percent, percentInTime, repeated, seconds, TREND_RUNS, unitOf, type Run } from '../progress.ts'
import { useData } from '../store.ts'
import { plural } from '../words.ts'
import { Chart } from './Chart.tsx'
import { Choice } from './Choice.tsx'
import { Header } from './Header.tsx'

/** A lesson's runs over time, and the mistakes that keep happening in it. */
export function Progress({ lesson, onPlay, onRepeats, onExit }: { lesson: Lesson; onPlay: () => void; onRepeats: () => void; onExit: () => void }) {
  const data = useData()
  const range = pianoRange(data)
  const every = data.history[lesson.id] ?? []
  const keys = [...new Set(every.flatMap((r) => r.key ?? []))]
  // One key can be much harder than another, so mixing them would hide progress.
  const [key, setKey] = useState<KeyName | 'all'>(every.at(-1)?.key ?? 'all')
  const runs = key === 'all' ? every : every.filter((r) => r.key === key)
  const score = data.lessons[lesson.id]
  const best = key === 'all' ? score?.best : Math.max(...runs.map(percent))
  const fits = !!sample(lesson, range, data.sightKey === 'any' ? undefined : data.sightKey)
  const repeats = repeated(data.mistakes, lesson.id)
  const unit = unitOf(sample(lesson, { low: 0, high: 127 })?.steps ?? [])
  const older = every.length < MOST_RUNS ? (score?.runs ?? 0) - every.length : 0
  return (
    <main className="progress">
      <Header title={lesson.name} back="Lessons" onExit={onExit} />
      {keys.length > 1 && (
        <Choice label="Key" value={key} onChange={(v) => setKey(v as KeyName | 'all')}>
          <option value="all">All keys</option>
          {keys.map((k) => <option key={k} value={k}>{keyTitle(k)}</option>)}
        </Choice>
      )}
      {keys.length === 1 && <p>{keyTitle(keys[0])}</p>}
      {runs.length > 0 ? <Figures key={key} runs={runs} best={best} unit={unit} /> : <p>No finished runs to chart yet. Each time you finish this lesson{lesson.away ? '' : ' with the keys hidden'}, it adds a point here.</p>}
      {older > 0 && <p className="tip">{older === 1 ? '1 earlier run was' : `${older} earlier runs were`} finished before charts were added{score ? ` (best ${score.best}%)` : ''}.</p>}
      {!lesson.away && <section>
        <h2>Repeated mistakes</h2>
        {repeats.length > 0 ? (
          <>
            <ul className="repeats">{repeats.map((r) => <li key={r.key}>{describeRepeat(r)}</li>)}</ul>
            <p className="tip">Each one leaves this list after 5 right first time in a row, without help.</p>
          </>
        ) : <p>None now. A note or chord is listed after you miss it 3 times over at least 2 runs.</p>}
      </section>}
      <div className="actions">
        {repeats.length > 0 && <button className="primary" onClick={onRepeats} disabled={!fits}>Practise repeated mistakes</button>}
        <button className={repeats.length ? undefined : 'primary'} onClick={onPlay} disabled={!fits}>Play this lesson</button>
      </div>
    </main>
  )
}

/** Round steps from zero to just above the slowest run. */
export function timeTicks(times: number[]): number[] {
  const most = Math.max(1000, ...times)
  const step = [500, 1000, 2000, 5000, 10_000, 20_000, 60_000, 300_000].find((s) => most / s <= 4) ?? 1_200_000
  return Array.from({ length: Math.ceil(most / step) + 1 }, (_, i) => i * step)
}

function Figures({ runs, best, unit }: { runs: Run[]; best?: number; unit: string }) {
  const times = runs.map((r) => r.ms)
  const timed = times.filter((t) => t !== null)
  const trends = describeTrends(runs)
  const same = atLatestTempo(runs)
  const tempo = same.at(-1)?.inTime.tempo
  const kept = same.map((r) => percentInTime(r.inTime))
  // The latest few together: one run alone jumps about.
  const recent = runs.slice(-5)
  const [accuracy, speed] = [median(recent.map(percent))!, median(recent.flatMap((r) => r.ms ?? []))]
  return (
    <>
      <dl className="figures">
        <div><dt>Right first time</dt><dd>{Math.round(accuracy)}%</dd><dd>{trends.accuracy ?? (best !== undefined && `Best ${best}%`)}</dd></div>
        {tempo && <div><dt>In time at {tempo}</dt><dd>{Math.round(median(kept.slice(-5))!)}%</dd><dd>{trends.time ?? `From ${plural(Math.min(5, kept.length), 'run')} at this tempo`}</dd></div>}
        <div><dt>Time to the next {unit}</dt><dd>{speed === null ? '–' : seconds(speed)}</dd><dd>{trends.speed}</dd></div>
      </dl>
      <p className="tip">
        {runs.length === 1 ? 'From your only run so far. Finish one more to start the charts.' : `Typical of your last ${recent.length} runs.`}
        {runs.length > 1 && runs.length < TREND_RUNS && ` After ${TREND_RUNS} runs, this page also says how you compare with when you started.`}
      </p>
      {runs.length > 1 && (
        <>
          <Chart title="Right first time" note="Higher is better." runs={runs} values={runs.map(percent)} ticks={[0, 50, 100]} format={(v) => `${v}%`} />
          {same.length > 1 && <Chart title={`In time at ${tempo} beats per minute`} note="Higher is better. Only runs at this tempo." runs={same} values={kept} ticks={[0, 50, 100]} format={(v) => `${v}%`} />}
          {timed.length > 1 && <Chart title={`Time to the next ${unit}`} note="Lower is faster. In time, the tempo decides this." runs={runs} values={times} ticks={timeTicks(timed)} format={seconds} short={(v) => `${v / 1000} s`} />}
          <details>
            <summary>Show every run as a table</summary>
            <table>
              <thead><tr><th>Run</th><th>Date</th><th>Right first time</th><th>In time</th><th>Time</th></tr></thead>
              <tbody>
                {runs.map((r, i) => (
                  <tr key={i}><td>{i + 1}</td><td>{new Date(r.at).toLocaleDateString(undefined, { dateStyle: 'medium' })}</td><td>{percent(r)}% ({r.clean} of {r.steps})</td><td>{r.inTime ? `${percentInTime(r.inTime)}% at ${r.inTime.tempo}` : '–'}</td><td>{r.ms === null ? '–' : seconds(r.ms)}</td></tr>
                )).reverse()}
              </tbody>
            </table>
          </details>
        </>
      )}
    </>
  )
}
