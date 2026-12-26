import type { Step } from '../music/lessons.ts'
import { stepName } from '../progress.ts'
import { Header } from './Header.tsx'
import { TimeUp } from './ResultParts.tsx'

interface Props { title: string; steps: Step[]; heard: boolean[]; /** The length of a practice timer that has run out. */ timeUp: number | null; onAgain: () => void; onExit: () => void }

export function ScrollResults({ title, steps, heard, timeUp, onAgain, onExit }: Props) {
  const missed = [...new Set(steps.filter((_, i) => !heard[i]).map(stepName))]
  return (
    <main className="results">
      <Header title={title} />
      <TimeUp minutes={timeUp} />
      <p className="big">{heard.filter(Boolean).length} <small>of {steps.length} heard as they went by</small></p>
      <p className="note">Lessons that scroll don't count towards your best scores or progress charts yet.</p>
      {missed.length > 0 && (
        <section>
          <h2>Not heard in time</h2>
          <p>{missed.join(', ')}</p>
        </section>
      )}
      <div className="actions">
        <button className="primary" onClick={onAgain}>Play again</button>
        <button onClick={onExit}>More lessons</button>
      </div>
    </main>
  )
}
