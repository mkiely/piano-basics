import { useEffect, useState } from 'react'
import { lessons, type Exercise, type Lesson } from './music/lessons.ts'
import { pianoRange } from './piano.ts'
import { getData, keepStorage, recordRun } from './store.ts'
import { Home } from './ui/Home.tsx'
import { Practice, type Outcome } from './ui/Practice.tsx'
import { Results } from './ui/Results.tsx'
import { Settings } from './ui/Settings.tsx'

const generate = (lesson: Lesson) => {
  const data = getData()
  const { length, misses } = data
  return lesson.generate({ random: Math.random, length, weight: (m) => misses[m] ?? 0, range: pianoRange(data) })
}

function useRoute() {
  const [hash, set] = useState(location.hash)
  useEffect(() => {
    const change = () => { set(location.hash); scrollTo(0, 0) }
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])
  return hash.replace(/^#\/?/, '')
}
const go = (path: string) => { location.hash = `/${path}` }

export function App() {
  const route = useRoute()
  if (route === 'settings') return <Settings onExit={() => go('')} />
  const lesson = lessons.find((l) => l.id === route)
  if (lesson) {
    // Null when the piano is too small for it. The home page says so.
    const first = generate(lesson)
    if (first) return <Session key={lesson.id} lesson={lesson} first={first} onExit={() => go('')} />
  }
  return <Home onPick={(l) => go(l.id)} onSettings={() => go('settings')} />
}

function Session({ lesson, first, onExit }: { lesson: Lesson; first: Exercise; onExit: () => void }) {
  const [run, setRun] = useState(() => ({ id: 0, review: false, exercise: first }))
  const [results, setResults] = useState<Outcome[] | null>(null)
  const [guided, setGuided] = useState(false)
  const begin = (exercise: Exercise, review: boolean) => {
    setResults(null)
    setRun((r) => ({ id: r.id + 1, review, exercise }))
  }
  if (!results)
    return (
      <Practice key={run.id} title={lesson.name} clef={lesson.clef} exercise={run.exercise} onExit={onExit}
        onDone={(r, guided) => {
          // Reviewing only the missed notes shouldn't count towards the lesson's best score.
          // With the keys showing, a right answer doesn't prove the note was read, so only keep the misses.
          recordRun(run.review || guided ? null : lesson.id, r.filter((o) => !guided || !o.clean).map((o) => ({ midis: o.step.notes.map((n) => n.midi), clean: o.clean })))
          keepStorage()
          setResults(r)
          setGuided(guided)
        }} />
    )
  return (
    <Results title={lesson.name} results={results} guided={guided} onExit={onExit}
      onAgain={() => begin(generate(lesson) ?? first, false)}
      onMissed={() => begin({ key: run.exercise.key, steps: results.filter((r) => !r.clean).map((r) => r.step) }, true)} />
  )
}
