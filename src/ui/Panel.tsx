import type { ReactNode } from 'react'

/** A box that a button with `popoverTarget={id}` opens over the screen. */
export const Panel = ({ id, title, onOpen, children }: { id: string; title: string; onOpen?: () => void; children: ReactNode }) => (
  <div id={id} className="panel" popover="auto" role="dialog" aria-label={title} onToggle={(e) => { if (e.newState === 'open') onOpen?.() }}>
    <header>
      <h2>{title}</h2>
      <button popoverTarget={id} popoverTargetAction="hide">Close</button>
    </header>
    {children}
  </div>
)
