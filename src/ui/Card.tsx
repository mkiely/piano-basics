import type { ReactNode } from 'react'

interface Props { name: string; preview?: ReactNode; disabled?: boolean; onPick: () => void; children: ReactNode; /** A second button under the first. */ more?: ReactNode }

/** One choice in a menu: a picture, a name and a line or two about it. */
export const Card = ({ name, preview, disabled, onPick, children, more }: Props) => (
  <li className={more ? 'with-more' : undefined}>
    <button className="lesson" onClick={onPick} disabled={disabled}>
      {preview}
      <span className="text">
        <strong>{name}</strong>
        {children}
      </span>
    </button>
    {more}
  </li>
)
