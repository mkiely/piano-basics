/** What the screens for playing share: `Practice`, `Scroll`, `Naming` and `Tap`. */
import { useMemo } from 'react'
import { mic, simulated } from '../audio/mic.ts'
import type { Step } from '../music/lessons.ts'
import { fullName } from '../music/theory.ts'
import { pianoRange } from '../piano.ts'
import { useData } from '../store.ts'
import { Keyboard } from './Keyboard.tsx'
import { Timer } from './Timer.tsx'
import { silentHelp } from './useMic.ts'

interface TopProps { title: string;
  /** Where the arrow leads. */
  back?: string
  onExit: () => void
  /** How much is done, out of `total`. */
  done: number; total: number
  label?: string
  /** The number of the current step. */
  count?: number }

export const LessonTop = ({ title, back = 'Lessons', onExit, done, total, label = 'Lesson progress', count }: TopProps) => (
  <>
    <header className="bar">
      <button className="quiet" onClick={onExit} aria-label={back} title={back}>←</button>
      <h1>{title}</h1>
      <span className="end">
        {count !== undefined && <span className="count">{Math.min(count, total)} / {total}</span>}
        <Timer />
      </span>
    </header>
    <progress value={done} max={total} aria-label={label} />
  </>
)

/** Anything the player should know about the microphone or the screen. `on` is whether the lesson is listening. */
export const Notices = ({ on, silent, needsTap }: { on: boolean; silent: boolean; needsTap: boolean }) => (
  <>
    {simulated && <p className="notice">Simulator: the microphone is not used. Click the keys to play. <a href={`./${location.hash}`}>Use the microphone instead</a></p>}
    {on && silent && <p className="notice" role="alert">{silentHelp()}</p>}
    {on && !silent && !simulated && needsTap && <p className="notice" role="status">Tap anywhere to keep the screen on while you play.</p>}
  </>
)

interface KeysProps { steps: Step[]; step?: Step;
  /** Show which keys to play. */
  open: boolean
  width: number
  /** In the simulator, how many seconds a key sounds. */
  ring: number }
/** The keyboard under the music. The simulator always has it, to play on. */
export function LessonKeys({ steps, step, open, width, ring }: KeysProps) {
  const data = useData()
  const all = useMemo(() => steps.flatMap((s) => s.notes.map((n) => n.midi)), [steps])
  if (!open && !simulated) return null
  const notes = (open && step?.notes) || []
  const fingers = open && data.showFingers ? step?.fingers : undefined
  return (
    <div className="keys">
      <Keyboard piano={pianoRange(data)} low={Math.min(...all)} high={Math.max(...all)} minOctaves={width >= 600 ? 3 : 1}
        show={notes.map((n) => n.midi)} fingers={fingers} hint={fingers && notes.map((n, i) => `${fullName(n)}, finger ${fingers[i]}`).join('; ')}
        onPlay={simulated ? (m) => mic.sound([m], ring) : undefined} />
    </div>
  )
}
