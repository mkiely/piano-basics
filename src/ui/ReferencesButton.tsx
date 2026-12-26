import type { ReactNode } from 'react'
import { update, useData } from '../store.ts'
import { ReferenceIcon } from './icons.tsx'

/** Turns the reference notes on and off during a lesson. */
export function ReferencesButton({ children }: { children?: ReactNode }) {
  const { showReferences } = useData()
  return (
    <button className="tool brief" aria-pressed={showReferences} aria-label="Reference notes" title="Label a few notes on the staff to count from"
      onClick={() => update({ showReferences: !showReferences })}><ReferenceIcon />{children}</button>
  )
}
