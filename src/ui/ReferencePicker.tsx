import { useState } from 'react'
import { addLabel, CHOICES, isSame, MOST, SETS, STAVES, type StaffName } from '../music/references.ts'
import { note, position } from '../music/theory.ts'
import { update, useData } from '../store.ts'
import { ledgerLines, OUTER } from './staff-layout.ts'
import { Staff } from './Staff.tsx'

const SCALE = 1.3
const EMPTY = [{ notes: [] }]
/** Room for every choice, in staff units. The two staves mirror each other, so both are the same height. */
const layoutOf = (staff: StaffName) => {
  const [low, high] = [CHOICES[staff][0], CHOICES[staff].at(-1)!].map((n) => position(note(n)))
  const top = (high - OUTER[staff].top) * 5 + 12
  return { top, height: top + 40 + (OUTER[staff].bottom - low) * 5 + 12 }
}
const LAYOUTS = { treble: layoutOf('treble'), bass: layoutOf('bass') }

/** Tap notes on each staff to choose which ones lessons label. */
export function ReferencePicker() {
  const { references: chosen } = useData()
  const [news, setNews] = useState('')
  const toggle = (staff: StaffName, name: string) => {
    const save = (names: string[]) => update({ references: { ...chosen, [staff]: names } })
    if (chosen[staff].includes(name)) {
      save(chosen[staff].filter((n) => n !== name))
      return setNews(`${name} is no longer labelled.`)
    }
    const added = addLabel(chosen[staff], name)
    if (!added) return setNews(`This staff has ${MOST} labels. Tap one to remove it first.`)
    save(added.names)
    setNews(`${name} is labelled${added.replaced.length ? ` instead of ${added.replaced.join(' and ')}, which was too close` : ''}.`)
  }
  return (
    <div className="picker">
      <div className="sets" role="group" aria-label="Ready-made sets">
        {SETS.map(({ name, labels }) => (
          <button key={name} aria-pressed={isSame(chosen, labels)} onClick={() => {
            update({ references: labels })
            setNews(`Labelled: ${[...new Set([...labels.bass, ...labels.treble])].join(', ')}.`)
          }}>{name}</button>
        ))}
      </div>
      <p>Tap a note to label it, or a label to remove it. Up to {MOST} on each staff.</p>
      {STAVES.map((staff) => {
        const { top, height } = LAYOUTS[staff]
        const y = (p: number) => (top + (OUTER[staff].top - p) * 5) * SCALE
        return (
          <div key={staff} className="picker-staff" role="group" aria-label={`${staff === 'treble' ? 'Treble' : 'Bass'} staff`}>
            <div>
              <Staff clef={staff} music="C" steps={EMPTY} layout={LAYOUTS[staff]} scale={SCALE} />
              <div className="picker-notes">
                {CHOICES[staff].map((name) => {
                  const p = position(note(name))
                  const on = chosen[staff].includes(name)
                  return (
                    <button key={name} aria-label={name} aria-pressed={on} onClick={() => toggle(staff, name)}>
                      <svg width="100%" height={height * SCALE} aria-hidden="true">
                        {ledgerLines(staff, p).map((l) => <line key={l} x1="0" x2="100%" y1={y(l)} y2={y(l)} />)}
                        <circle cx="50%" cy={y(p)} r={on ? 9 : 5} />
                        {on && <text x="50%" y={y(p)} dy="0.36em">{name[0]}</text>}
                      </svg>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )
      })}
      <p className="row" role="status">{news}</p>
    </div>
  )
}
