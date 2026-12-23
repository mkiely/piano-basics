import { useEffect, useState } from 'react'
import { groups, type Exercise, type Lesson } from './music/lessons.ts'
import { pianoRange } from './piano.ts'
import { parseRoute } from './route.ts'
import { getData, keepStorage, recordRun } from './store.ts'
import { Group } from './ui/Group.tsx'
import { Home } from './ui/Home.tsx'
import { Practice, type Outcome } from './ui/Practice.tsx'
import { Results } from './ui/Results.tsx'
import { Settings } from './ui/Settings.tsx'
import { Theory, TheoryPage } from './ui/Theory.tsx'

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
  return parseRoute(hash)
}
const go = (path: string) => { location.hash = `/${path}` }

export function App() {
  const route = useRoute()
  if (route.page === 'settings') return <Settings onExit={() => go('')} />
  if (route.page === 'home') return <Home onPick={(g) => go(`group/${g.id}`)} onTheory={() => go('theory')} onSettings={() => go('settings')} />
  if (route.page === 'theory')
    return route.topic
      ? <TheoryPage topic={route.topic} onExit={() => go('theory')} />
      : <Theory onPick={(t) => go(`theory/${t.id}`)} onExit={() => go('')} />
  if (route.page === 'lesson') {
    const { lesson } = route
    // Null when the piano is too small for it. The group page below says so.
    const first = generate(lesson)
    if (first) return <Session key={lesson.id} lesson={lesson} first={first} onExit={() => go(`group/${lesson.group}`)} />
  }
  const group = route.page === 'group' ? route.group : groups.find((g) => g.id === route.lesson.group)!
  return <Group group={group} onPick={(l) => go(l.id)} onExit={() => go('')} />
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
      onMissed={() => begin({ key: run.exercise.key, // On its own, a missed note has nothing held under it.
        steps: results.filter((r) => !r.clean).map(({ step: { notes, label } }) => ({ notes, label })) }, true)} />
  )
}
