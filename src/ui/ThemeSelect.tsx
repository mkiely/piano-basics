import { THEMES, type Theme } from '../data.ts'
import { update, useData } from '../store.ts'

export function ThemeSelect() {
  const { theme } = useData()
  return (
    <select aria-label="Theme" value={theme} onChange={(e) => update({ theme: e.target.value as Theme })}>
      {Object.entries(THEMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  )
}
