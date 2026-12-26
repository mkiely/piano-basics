import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { describeLimits, prepare, type Piece } from '../music/piece.ts'
import type { Part } from '../music/musicxml.ts'
import { keyTitle } from '../music/signatures.ts'
import { openMusic } from '../open-music.ts'
import { pianoRange, type Range } from '../piano.ts'
import { addPiece, deletePiece, getPiece, listPieces, type SavedPiece } from '../pieces.ts'
import { missed, onItsOwn, seconds, typicalTime, unitOf, type Outcome } from '../progress.ts'
import { keepStorage, useData } from '../store.ts'
import { Card } from './Card.tsx'
import { Practice } from './Practice.tsx'
import { Preview } from './Preview.tsx'
import { Timer } from './Timer.tsx'

const UNAVAILABLE = "This browser won't keep music, perhaps because the window is private."
const usePianoRange = (): Range => {
  const { low, high } = pianoRange(useData())
  return useMemo(() => ({ low, high }), [low, high])
}
const Header = ({ title, back, onExit }: { title: string; back: string; onExit: () => void }) => (
  <header className="bar">
    <button className="quiet" onClick={onExit}>← {back}</button>
    <h1 className="cut">{title}</h1>
    <span className="end"><Timer /></span>
  </header>
)

export function Pieces({ onPick, onExit }: { onPick: (id: string) => void; onExit: () => void }) {
  const range = usePianoRange()
  const [pieces, setPieces] = useState<SavedPiece[] | null>(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  /** The parts of a file with more than one, to choose from. */
  const [parts, setParts] = useState<Part[] | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  useEffect(() => { listPieces().then(setPieces, () => { setPieces([]); setProblem(UNAVAILABLE) }) }, [])

  const add = async ({ piece, name }: Part, several: boolean) => {
    try {
      const { id } = await addPiece(piece, several ? name : undefined)
      keepStorage()
      onPick(id)
    } catch {
      setProblem(`${UNAVAILABLE} It may also be out of space.`)
    }
  }
  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    setProblem('')
    setParts(null)
    setBusy(true)
    const score = await openMusic(file)
    setBusy(false)
    // Lets the same file be chosen again.
    input.value = ''
    if (!score.ok) setProblem(score.message)
    else if (score.parts.length > 1) setParts(score.parts)
    else await add(score.parts[0], false)
  }
  return (
    <main>
      <Header title="Your music" back="Home" onExit={onExit} />
      <p className="lead">Open a MusicXML file and practise it like a lesson. Most notation programs can export one, ending in .musicxml, .mxl or .xml. It stays on this device.</p>
      <div className="actions start">
        <button className="primary" onClick={() => picker.current!.click()} disabled={busy}>{busy ? 'Opening…' : 'Open a file'}</button>
        {/* Phones often don't know these endings, and would make the files impossible to choose. So any file can be, and it is checked. */}
        <input ref={picker} type="file" aria-label="Music file" hidden onChange={open} />
      </div>
      {problem && <p className="notice" role="alert">{problem}</p>}
      {parts && (
        <section className="parts" aria-label="Choose a part">
          <h2>Which part do you want to play?</h2>
          <div className="actions start">
            {parts.map((p, i) => <button key={i} onClick={() => void add(p, true)}>{p.name}</button>)}
            <button className="quiet" onClick={() => setParts(null)}>Cancel</button>
          </div>
        </section>
      )}
      {pieces?.length === 0 && !problem && <p className="tip">Nothing here yet.</p>}
      <ul className="list">{pieces?.map((p) => <PieceCard key={p.id} piece={p} range={range} onPick={() => onPick(p.id)} />)}</ul>
      {!!pieces?.length && <p className="tip">Backup files don't include your music, so keep the files you opened.</p>}
    </main>
  )
}

function PieceCard({ piece, range, onPick }: { piece: SavedPiece; range: Range; onPick: () => void }) {
  const music = useMemo(() => prepare(piece, range).music, [piece, range])
  return (
    <Card name={piece.title} onPick={onPick} preview={music && <Preview clef={music.clef} exercise={music.exercise} />}>
      <span>{piece.part ? `${piece.part}, ` : ''}{piece.bars} {piece.bars === 1 ? 'bar' : 'bars'}, {keyTitle(piece.keys[0].key)}</span>
    </Card>
  )
}

/** Loads a piece before showing something about it. */
function Loaded({ id, onExit, children }: { id: string; onExit: () => void; children: (piece: SavedPiece) => ReactNode }) {
  const [piece, setPiece] = useState<SavedPiece | null | undefined>(null)
  useEffect(() => {
    let here = true
    getPiece(id).then((p) => { if (here) setPiece(p) }, () => { if (here) setPiece(undefined) })
    return () => { here = false }
  }, [id])
  if (piece) return children(piece)
  return <main><Header title="Your music" back="Your music" onExit={onExit} />{piece === undefined && <p className="notice">This music isn't on this device any more.</p>}</main>
}

const LENGTHS = [4, 8, 16]
/** Choose which bars to play, after reading what can't be checked. */
export const PiecePage = ({ id, onPlay, onExit }: { id: string; onPlay: (from: number, to: number) => void; onExit: () => void }) =>
  <Loaded id={id} onExit={onExit}>{(piece) => <Choose piece={piece} onPlay={onPlay} onExit={onExit} />}</Loaded>

function Choose({ piece, onPlay, onExit }: { piece: SavedPiece; onPlay: (from: number, to: number) => void; onExit: () => void }) {
  const range = usePianoRange()
  const [from, setFrom] = useState(0)
  const [length, setLength] = useState(piece.bars > 8 ? 8 : piece.bars)
  const [problem, setProblem] = useState('')
  const to = Math.min(piece.bars, from + length) - 1
  const prepared = useMemo(() => prepare(piece, range, from, to), [piece, range, from, to])
  const { music } = prepared
  const remove = async () => {
    if (!confirm(`Delete ${piece.title} from this device? The file you opened isn't touched.`)) return
    try {
      await deletePiece(piece.id)
      onExit()
    } catch {
      setProblem("It couldn't be deleted. Try again.")
    }
  }
  return (
    <main className="piece">
      <Header title={piece.title} back="Your music" onExit={onExit} />
      {piece.part && <p className="lead">{piece.part}</p>}
      <div className="bars-choice">
        <label className="key-choice">Start at bar
          <select value={from} onChange={(e) => setFrom(Number(e.target.value))}>
            {Array.from({ length: piece.bars }, (_, i) => <option key={i} value={i}>{i + piece.firstBar}</option>)}
          </select>
        </label>
        <label className="key-choice">Play
          <select value={length} onChange={(e) => setLength(Number(e.target.value))}>
            {LENGTHS.filter((n) => n < piece.bars).map((n) => <option key={n} value={n}>{n} bars</option>)}
            <option value={piece.bars}>To the end</option>
          </select>
        </label>
      </div>
      <div className="actions start">
        <button className="primary" onClick={() => onPlay(from, to)} disabled={!music}>Play {barsTitle(piece, from, to)}</button>
        <button onClick={() => void remove()}>Delete</button>
      </div>
      {problem && <p className="notice" role="alert">{problem}</p>}
      <section>
        <h2>Before you play</h2>
        {!music && <p>There is nothing to play in these bars.</p>}
        <ul className="limits">{describeLimits(piece, prepared).map((l) => <li key={l}>{l}</li>)}</ul>
      </section>
    </main>
  )
}
const barsTitle = ({ firstBar }: Piece, from: number, to: number) => (from === to ? `bar ${from + firstBar}` : `bars ${from + firstBar} to ${to + firstBar}`)

interface PlayProps { id: string; from: number; to: number; onTime: (ms: number) => void;
  /** The minutes that were set, if the practice timer has run out. */
  takeTimeUp: () => number | null; onExit: () => void }
export const PlayPiece = (props: PlayProps) => <Loaded id={props.id} onExit={props.onExit}>{(piece) => <Play {...props} piece={piece} />}</Loaded>

function Play({ piece, from, to, onTime, takeTimeUp, onExit }: PlayProps & { piece: SavedPiece }) {
  const range = usePianoRange()
  // Fixed while it is played.
  const [{ music }] = useState(() => prepare(piece, range, from, to))
  const [run, setRun] = useState(() => ({ id: 0, exercise: music?.exercise }))
  const [done, setDone] = useState<{ results: Outcome[]; timeUp: number | null } | null>(null)
  const title = `${piece.title}, ${barsTitle(piece, from, Math.min(to, piece.bars - 1))}`
  if (!music || !run.exercise) return <main><Header title={piece.title} back="Back" onExit={onExit} /><p className="notice">There is nothing to play in these bars.</p></main>
  const begin = (exercise = music.exercise) => {
    setDone(null)
    setRun(({ id }) => ({ id: id + 1, exercise }))
  }
  if (!done) return <Practice key={run.id} title={title} clef={music.clef} exercise={run.exercise} onTime={onTime} onExit={onExit} onDone={(results) => setDone({ results, timeUp: takeTimeUp() })} />
  const { results, timeUp } = done
  const misses = missed(results)
  const time = typicalTime(results)
  return (
    <main className="results">
      <header className="bar"><span /><h1 className="cut">{title}</h1><span className="end"><Timer /></span></header>
      {timeUp !== null && <p className="time-up" role="status">Your {timeUp} minutes of practice are done. <a href="#/time">See what you did today</a></p>}
      <p className="big">{results.filter((r) => r.clean).length} <small>of {results.length} right first time</small></p>
      {time !== null && <p className="pace"><strong>{seconds(time)}</strong> typical time to the next {unitOf(results.map((r) => r.step))}</p>}
      <p className="note">Your own music doesn't count towards your scores or progress charts yet.</p>
      {misses.length > 0 && (
        <section>
          <h2>To review</h2>
          <ul className="missed">{misses.map((m) => <li key={m.name}><strong>{m.name}</strong> {m.detail}</li>)}</ul>
        </section>
      )}
      <div className="actions">
        {misses.length > 0 && <button className="primary" onClick={() => begin({ key: music.exercise.key, steps: results.filter((r) => !r.clean).map((r) => onItsOwn(r.step)) })}>Practise these misses</button>}
        <button className={misses.length ? undefined : 'primary'} onClick={() => begin()}>Play again</button>
        <button onClick={onExit}>Choose other bars</button>
      </div>
    </main>
  )
}
