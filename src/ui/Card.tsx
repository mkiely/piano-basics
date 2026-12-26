import type { ReactNode } from 'react'

interface Props { name: string; preview?: ReactNode; disabled?: boolean; onPick: () => void; /** Where the player is now. */ current?: boolean; children: ReactNode; /** A second button beside the first. */ more?: ReactNode }

/** One choice in a menu: a picture, a name and a line or two about it. */
export const Card = ({ name, preview, disabled, onPick, children, more, current }: Props) => (
  <li className={more ? 'with-more' : undefined}>
    <button className="lesson" onClick={onPick} disabled={disabled} aria-current={current ? 'step' : undefined}>
      {preview}
      <span className="text">
        <strong>{name}</strong>
        {children}
      </span>
    </button>
    {more}
  </li>
)
