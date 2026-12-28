import { useEffect, useMemo, useState } from 'react'
import { canReadAhead, canScroll, groups, hasKey, type Context, type Exercise, type Group as GroupInfo, type Lesson } from './music/lessons.ts'
import { describeStanding, pathKey, pathRuns, standing, type Level } from './music/path.ts'
import { keyTitle } from './music/signatures.ts'
import { MOST_SHEETS } from './music/worksheets.ts'
import { pianoRange } from './piano.ts'
import { mistakeKey, onItsOwn, practiseRepeats, repeated, type Outcome } from './progress.ts'
import { parseRoute } from './route.ts'
import { getData, keepStorage, recordPractice, recordRun, currentProfile, useProfiles } from './store.ts'
import { getTimer, millisecondsLeft, runTimer, stopTimer } from './timer.ts'
import { Group } from './ui/Group.tsx'
import { Home } from './ui/Home.tsx'
import { Packet } from './ui/Packet.tsx'
import { Naming } from './ui/Naming.tsx'
import { LevelPage, Path } from './ui/Path.tsx'
import { PiecePage, Pieces, PlayPiece } from './ui/Pieces.tsx'
import { Practice } from './ui/Practice.tsx'
import { Progress } from './ui/Progress.tsx'
import { Results } from './ui/Results.tsx'
import { Scroll } from './ui/Scroll.tsx'
import { ScrollResults } from './ui/ScrollResults.tsx'
import { Settings } from './ui/Settings.tsx'
import { Test } from './ui/Test.tsx'
import { Rhythms, Tap } from './ui/Tap.tsx'
import { Theory, TheoryPage } from './ui/Theory.tsx'
import { Time } from './ui/Time.tsx'

const context = (): Context => {
  const data = getData()
  return { random: Math.random, length: data.length, weight: (m) => data.misses[m] ?? 0, range: pianoRange(data), key: data.sightKey === 'any' ? undefined : data.sightKey }
}
/** The learning path chooses the key itself. */
const contextFor = (lesson: Lesson, onPath: boolean): Context => {
  const ctx = context()
  return onPath ? { ...ctx, key: pathKey(lesson, ctx.range, ctx.random) } : ctx
}
const generate = (lesson: Lesson, onPath = false) => lesson.generate(contextFor(lesson, onPath))
const practise = (lesson: Lesson, onPath = false) => practiseRepeats(lesson, getData().mistakes, contextFor(lesson, onPath))

function useRoute() {
  const [hash, set] = useState(location.hash)
  useEffect(() => {
    const change = () => { set(location.hash); scrollTo(0, 0) }
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])
  return parseRoute(hash)
}
const newSheet = ({ id }: Level) => `path/${id}/print/${1 + Math.floor(Math.random() * MOST_SHEETS)}`
const go = (path: string) => { location.hash = `/${path}` }

export function App() {
  const route = useRoute()
  const { current } = useProfiles()
  if (route.page === 'settings') return <Settings onExit={() => go('')} />
  if (route.page === 'time') return <Time onExit={() => go('')} />
  if (route.page === 'home') return <Home onPick={(g) => go(`group/${g.id}`)} onPath={() => go('path')} onRhythm={() => go('rhythm')} onPieces={() => go('pieces')} onTheory={() => go('theory')} onSettings={() => go('settings')} />
  if (route.page === 'theory')
    return route.topic
      ? <TheoryPage topic={route.topic} onExit={() => go('theory')} />
      : <Theory onPick={(t) => go(`theory/${t.id}`)} onExit={() => go('')} />
  if (route.page === 'rhythm') {
    const { kind } = route
    return kind
      ? <Tap key={`${current} ${kind.id}`} kind={kind} onTime={(ms) => spendTime(current, { id: 'rhythm' }, ms)} takeTimeUp={() => takeTimeUp(current)} onExit={() => go('rhythm')} />
      : <Rhythms onPick={(k) => go(`rhythm/${k.id}`)} onExit={() => go('')} />
  }
  if (route.page === 'pieces') {
    const { piece, bars, along } = route
    const play = (along?: boolean) => (from: number, to: number) => go(`pieces/${piece}/${from}-${to}${along ? '/along' : ''}`)
    if (!piece) return <Pieces onPick={(id) => go(`pieces/${id}`)} onExit={() => go('')} />
    return bars
      ? <PlayPiece key={`${current} ${piece} ${bars.from} ${bars.to} ${along}`} id={piece} {...bars} along={along} onTime={(ms) => spendTime(current, { id: 'pieces' }, ms)} takeTimeUp={() => takeTimeUp(current)}
          onBars={play(along)} onExit={() => go(`pieces/${piece}`)} />
      : <PiecePage key={piece} id={piece} onPlay={play()} onAlong={play(true)} onExit={() => go('pieces')} />
  }
  if (route.page === 'group') return <LessonGroup group={route.group} />
  if (route.page === 'path') {
    const { level } = route
    return level
      ? <LevelPage level={level} onLesson={(l) => go(`path/${level.id}/${l.id}`)} onTest={() => go(`path/${level.id}/test`)} onPrint={() => go(newSheet(level))} onExit={() => go('path')} />
      : <Path onPick={(l) => go(`path/${l.id}`)} onExit={() => go('')} />
  }
  if (route.page === 'packet') {
    const { level, sheet } = route
    // A new sheet takes the place of the last one, so that Back still leaves.
    return <Packet level={level} sheet={sheet} onExit={() => go(`path/${level.id}`)} onNew={() => location.replace(`#/${newSheet(level)}`)} />
  }
  if (route.page === 'test') {
    const { level } = route
    return <Test key={`${current} ${level.id}`} level={level} onTime={(lesson, ms) => spendTime(current, lesson, ms)} takeTimeUp={() => takeTimeUp(current)}
      onLesson={(l) => go(`path/${level.id}/${l.id}`)} onLevel={(l) => go(`path/${l.id}`)} onExit={() => go(`path/${level.id}`)} />
  }
  const { lesson } = route
  const [toGroup, toProgress] = [() => go(`group/${lesson.group}`), () => go(`progress/${lesson.id}`)]
  if (route.page === 'lesson') {
    if (route.scroll && canScroll(lesson)) {
      const music = generate(lesson)
      return music ? <ScrollSession key={`${current} ${lesson.id} scroll`} player={current} lesson={lesson} first={music} onExit={toGroup} />
        : <LessonGroup group={groups.find((g) => g.id === lesson.group)!} />
    }
    const repeats = !!route.repeats
    const { level } = route
    const toLevel = () => go(`path/${level!.id}`)
    const first = repeats ? practise(lesson) : generate(lesson, !!level)
    if (first) return <Session key={`${current} ${lesson.id} ${repeats} ${level?.id}`} player={current} lesson={lesson} first={first} repeats={repeats} onPath={!!level} onExit={level ? toLevel : repeats ? toProgress : toGroup} onProgress={toProgress} />
    // The piano is too small for it, which the group page says.
    if (!repeats) return <LessonGroup group={groups.find((g) => g.id === lesson.group)!} />
  }
  return <Progress lesson={lesson} onPlay={() => go(lesson.id)} onRepeats={() => go(`${lesson.id}/repeats`)} onExit={toGroup} />
}

const LessonGroup = ({ group }: { group: GroupInfo }) =>
  <Group group={group} onPick={(l) => go(getData().scrolling && canScroll(l) ? `${l.id}/scroll` : l.id)} onProgress={(l) => go(`progress/${l.id}`)} onExit={() => go('')} />

const titleOf = (lesson: Lesson, { key }: Exercise) => (lesson.keyed ? `${lesson.name}: ${keyTitle(key)}` : lesson.name)
/** Save practice time, unless this player's profile has just been deleted in another window. */
const spendTime = (player: string, lesson: Pick<Lesson, 'id'>, ms: number) => {
  if (player !== currentProfile()) return
  recordPractice(lesson.id, ms)
  runTimer(player, ms)
}
/** The minutes that were set, if the practice timer has run out. It is then cleared. */
function takeTimeUp(player: string): number | null {
  const timer = getTimer(player)
  if (!timer || millisecondsLeft(timer) !== 0) return null
  stopTimer()
  return timer.minutes
}

function ScrollSession({ player, lesson, first, onExit }: { player: string; lesson: Lesson; first: Exercise; onExit: () => void }) {
  const [run, setRun] = useState({ id: 0, exercise: first })
  const [done, setDone] = useState<{ heard: boolean[]; timeUp: number | null } | null>(null)
  const title = titleOf(lesson, run.exercise)
  if (!done)
    return <Scroll key={run.id} title={title} clef={lesson.clef} exercise={run.exercise} inKey={hasKey(lesson)} onTime={(ms) => spendTime(player, lesson, ms)} onExit={onExit}
      onDone={(heard) => setDone({ heard, timeUp: takeTimeUp(player) })} />
  return <ScrollResults title={title} steps={run.exercise.steps} {...done} onExit={onExit}
    onAgain={() => {
      setDone(null)
      setRun(({ id }) => ({ id: id + 1, exercise: generate(lesson) ?? first }))
    }} />
}

interface SessionProps { player: string; lesson: Lesson; first: Exercise; repeats: boolean;
  /** Played as part of the learning path. */
  onPath: boolean; onExit: () => void; onProgress: () => void }

function Session({ player, lesson, first, repeats, onPath, onExit, onProgress }: SessionProps) {
  // Fixed when a run begins, so changing the setting can't affect how it is scored. The learning path judges readiness, so it stays as usual.
  const readsAhead = (review: boolean) => canReadAhead(lesson) && !review && !onPath && getData().readAhead
  const [run, setRun] = useState(() => ({ id: 0, review: repeats, readAhead: readsAhead(repeats), exercise: first }))
  const [results, setResults] = useState<Outcome[] | null>(null)
  const [guided, setGuided] = useState(false)
  /** The minutes that were set, once a lesson ends with the time up. */
  const [timeUp, setTimeUp] = useState<number | null>(null)
  const spend = (ms: number) => spendTime(player, lesson, ms)
  const title = titleOf(lesson, run.exercise)
  const begin = (exercise: Exercise, review: boolean) => {
    setResults(null)
    setRun((r) => ({ id: r.id + 1, review, readAhead: readsAhead(review), exercise }))
  }
  // Fixed when a run begins, so marks don't change under the player. Extra practice is all trouble spots, so it has none.
  const careful = useMemo(() => {
    const { markRepeats, mistakes } = getData()
    if (run.review || lesson.byEar || !markRepeats) return undefined
    const keys = new Set(repeated(mistakes).map((r) => r.key))
    return run.exercise.steps.map((s) => keys.has(mistakeKey(lesson.clef, s)))
  }, [run, lesson])
  const finish = (r: Outcome[], guided: boolean) => {
    // Only a whole lesson, played without the keys showing, can be compared with other runs.
    // Reading ahead tests memory too, so its mistakes don't show which notes are hard to read either.
    if (!run.readAhead) recordRun(lesson, r, !run.review && !guided, undefined, lesson.keyed && run.exercise.key)
    keepStorage()
    setResults(r)
    setGuided(guided)
    setTimeUp(takeTimeUp(player))
  }
  if (!results && lesson.away)
    return <Naming key={run.id} title={title} clef={lesson.clef} exercise={run.exercise} inKey={hasKey(lesson)} careful={careful} onTime={spend} onExit={onExit} onDone={(r) => finish(r, false)} />
  if (!results)
    return (
      <Practice key={run.id} title={title} clef={lesson.clef} exercise={run.exercise} inKey={hasKey(lesson)} careful={careful} byEar={lesson.byEar} timed={!lesson.byEar} readAhead={run.readAhead} onTime={spend} onExit={onExit} onDone={finish} />
    )
  return (
    <Results title={title} lesson={lesson} music={run.exercise.key} results={results} guided={guided} review={run.review} readAhead={run.readAhead} timeUp={timeUp}
      standing={onPath ? describeStanding(standing(pathRuns(getData(), lesson))) : undefined} onExit={onExit} onProgress={onProgress}
      onAgain={() => begin(generate(lesson, onPath) ?? first, false)}
      onRepeats={() => {
        const exercise = practise(lesson, onPath)
        if (exercise) begin(exercise, true)
      }}
      onMissed={() => begin({
        key: run.exercise.key,
        steps: results.filter((r) => !r.clean).map((r) => onItsOwn(r.step)) }, true)} />
  )
}
