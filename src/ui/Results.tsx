import { describe } from '../music/lessons.ts'
import type { Outcome } from './Practice.tsx'

interface Props { title: string; results: Outcome[]; guided: boolean; onAgain: () => void; onMissed: () => void; onExit: () => void }

export function Results({ title, results, guided, onAgain, onMissed, onExit }: Props) {
  const clean = results.filter((r) => r.clean).length
  const missed = [...new Set(results.filter((r) => !r.clean).map((r) => describe({ ...r.step, label: r.step.notes.length > 2 ? r.step.label : undefined })))]
  return (
    <main className="results">
      <h1>{title}</h1>
      <p className="big">{clean} <small>of {results.length} right first time</small></p>
      {guided && <p className="note">The keys were showing, so this doesn't count towards your best score.</p>
      }
      {missed.length > 0 && (
        <section>
          <h2>To review</h2>
          <ul className="missed">{missed.map((m) => <li key={m}>{m}</li>)}</ul>
        </section>
      )}
      <div className="actions">
        {missed.length > 0 && <button className="primary" onClick={onMissed}>Practise these</button>}
        <button className={missed.length ? undefined : 'primary'} onClick={onAgain}>Play again</button>
        <button onClick={onExit}>More lessons</button>
      </div>
    </main>
  )
}
