import { THEMES, type Theme } from '../data.ts'
import { update, useData } from '../store.ts'
import { MixerIcon } from './icons.tsx'

/** The themes behind one button. It stays open, so that they can be compared. */
export function ThemeMenu() {
  const { theme } = useData()
  return (
    <>
      <button className="icon" popoverTarget="theme" aria-label="Theme" title="Theme"><MixerIcon /></button>
      <div id="theme" className="panel" popover="auto" role="dialog" aria-label="Theme">
        <header>
          <h2>Theme</h2>
          <button popoverTarget="theme" popoverTargetAction="hide">Close</button>
        </header>
        <div className="actions" data-columns={1}>
          {Object.entries(THEMES).map(([id, name]) => <button key={id} aria-pressed={theme === id} onClick={() => update({ theme: id as Theme })}>{name}</button>)}
        </div>
      </div>
    </>
  )
}
