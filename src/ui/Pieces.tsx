import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { barsAfter, describeLimits, prepare, type Piece } from '../music/piece.ts'
import type { Part } from '../music/musicxml.ts'
import { keyTitle } from '../music/signatures.ts'
import { openMusic } from '../open-music.ts'
import { pianoRange, type Range } from '../piano.ts'
import { addPiece, deletePiece, getPiece, listPieces, type SavedPiece } from '../pieces.ts'
import { missed, onItsOwn, type Outcome } from '../progress.ts'
import { keepStorage, useData } from '../store.ts'
import { plural } from '../words.ts'
import { Card } from './Card.tsx'
import { ButtonChoice, Choice } from './Choice.tsx'
import { Header } from './Header.tsx'
import { Practice } from './Practice.tsx'
import { Preview } from './Preview.tsx'
import { Score, TimeUp, ToReview } from './ResultParts.tsx'

const UNAVAILABLE = "This browser won't keep music, perhaps because the window is private."
const usePianoRange = (): Range => {
  const { low, high } = pianoRange(useData())
  return useMemo(() => ({ low, high }), [low, high])
}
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
      <Header cut title="Your music" back="Home" onExit={onExit} />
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
      <span>{piece.part ? `${piece.part}, ` : ''}{plural(piece.bars, 'bar')}, {keyTitle(piece.keys[0].key)}</span>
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
  return <main><Header cut title="Your music" back="Your music" onExit={onExit} />{piece === undefined && <p className="notice">This music isn't on this device any more.</p>}</main>
}

const LENGTHS = [4, 8, 16]
/** The bars last played of each piece, until the app is closed, so that choosing others starts from there. */
const lastPlayed = new Map<string, { from: number; to: number }>()
/** Choose which bars to play, after reading what can't be checked. */
export const PiecePage = ({ id, onPlay, onExit }: { id: string; onPlay: (from: number, to: number) => void; onExit: () => void }) =>
  <Loaded id={id} onExit={onExit}>{(piece) => <Choose piece={piece} onPlay={onPlay} onExit={onExit} />}</Loaded>

function Choose({ piece, onPlay, onExit }: { piece: SavedPiece; onPlay: (from: number, to: number) => void; onExit: () => void }) {
  const range = usePianoRange()
  const lengths = LENGTHS.filter((n) => n < piece.bars)
  const last = lastPlayed.get(piece.id)
  const [from, setFrom] = useState(last?.from ?? 0)
  // Fewer bars than any choice were played only where the piece ended, so the next longer choice gives the same ones.
  const [length, setLength] = useState(last ? lengths.find((n) => n > last.to - last.from) ?? piece.bars : piece.bars > 8 ? 8 : piece.bars)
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
      <Header cut title={piece.title} back="Your music" onExit={onExit} />
      {piece.part && <p className="lead">{piece.part}</p>}
      <div className="choices">
        <Choice label="Start at bar" value={from} onChange={(v) => setFrom(Number(v))}>
          {Array.from({ length: piece.bars }, (_, i) => <option key={i} value={i}>{i + piece.firstBar}</option>)}
        </Choice>
        {lengths.length > 0 && <ButtonChoice label="Play" value={length} options={[...lengths.map((n) => [n, `${n} bars`] as const), [piece.bars, 'To the end']]} onChange={setLength} />}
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
  takeTimeUp: () => number | null; onBars: (from: number, to: number) => void; onExit: () => void }
export const PlayPiece = (props: PlayProps) => <Loaded id={props.id} onExit={props.onExit}>{(piece) => <Play {...props} piece={piece} />}</Loaded>

function Play({ piece, from, to, onTime, takeTimeUp, onBars, onExit }: PlayProps & { piece: SavedPiece }) {
  const range = usePianoRange()
  // Fixed while it is played.
  const [{ music }] = useState(() => prepare(piece, range, from, to))
  const [run, setRun] = useState(() => ({ id: 0, exercise: music?.exercise }))
  const [done, setDone] = useState<{ results: Outcome[]; timeUp: number | null } | null>(null)
  useEffect(() => { if (from < piece.bars) lastPlayed.set(piece.id, { from, to: Math.min(to, piece.bars - 1) }) }, [piece, from, to])
  const next = barsAfter(piece, from, to)
  const title = `${piece.title}, ${barsTitle(piece, from, Math.min(to, piece.bars - 1))}`
  if (!music || !run.exercise) return <main><Header cut title={piece.title} back="Back" onExit={onExit} /><p className="notice">There is nothing to play in these bars.</p></main>
  const begin = (exercise = music.exercise) => {
    setDone(null)
    setRun(({ id }) => ({ id: id + 1, exercise }))
  }
  if (!done) return <Practice key={run.id} title={title} clef={music.clef} exercise={run.exercise} onTime={onTime} onExit={onExit} onDone={(results) => setDone({ results, timeUp: takeTimeUp() })} />
  const { results, timeUp } = done
  const misses = missed(results)
  return (
    <main className="results">
      <Header cut title={title} />
      <TimeUp minutes={timeUp} />
      <Score results={results} />
      <p className="note">Your own music doesn't count towards your scores or progress charts yet.</p>
      <ToReview misses={misses} />
      <div className="actions">
        {misses.length > 0 && <button className="primary" onClick={() => begin({ key: music.exercise.key, steps: results.filter((r) => !r.clean).map((r) => onItsOwn(r.step)) })}>Practise these misses</button>}
        <button className={misses.length ? undefined : 'primary'} onClick={() => begin()}>Play again</button>
        {next && <button onClick={() => onBars(next.from, next.to)}>Play {barsTitle(piece, next.from, next.to)}</button>}
        <button onClick={onExit}>Choose other bars</button>
      </div>
    </main>
  )
}
