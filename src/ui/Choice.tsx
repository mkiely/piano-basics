import type { ReactNode } from 'react'

/** A labelled menu above a list of lessons. `children` are its options. */
export const Choice = ({ label, value, onChange, children }: { label: string; value: string | number; onChange: (value: string) => void; children: ReactNode }) => (
  <label className="key-choice">{label}
    <select value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
  </label>
)
