import type { ReactNode } from 'react'
import { Timer } from './Timer.tsx'

interface Props { title: string;
  /** Where the button leads. Without it there is no button, as after a lesson, which has its own at the end. */
  back?: string
  onExit?: () => void
  /** For a title of any length: cut it short. */
  cut?: boolean
  /** What stands beside the timer. */
  children?: ReactNode }

/** The top of every screen but the home page. */
export const Header = ({ title, back, onExit, cut, children }: Props) => (
  <header className="bar">
    {back ? <button className="quiet" onClick={onExit}>← {back}</button> : <span />}
    <h1 className={cut ? 'cut' : undefined}>{title}</h1>
    <span className="end">{children}<Timer /></span>
  </header>
)
