import { useState, type FormEvent } from 'react'
import { LONGEST_NAME, tidyName } from '../data.ts'
import { addProfile, deleteProfile, nameProblem, renameProfile, savingPaused, switchProfile, useProfiles, type ProfileInfo } from '../store.ts'
import { plural } from '../words.ts'
import { useBackup } from './useBackup.ts'

const NOT_SAVED = "This browser wouldn't save the change."
type Open = { id: string; to: 'rename' | 'delete' } | null

/** Add, rename, choose and delete the people who play on this device. */
export function Profiles() {
  const { profiles, current } = useProfiles()
  const [open, setOpen] = useState<Open>(null)
  const [adding, setAdding] = useState(false)
  const paused = savingPaused()
  const several = profiles.length > 1
  return (
    <section>
      <h2>Profiles</h2>
      <p>{several
        ? 'Each person has their own scores, charts and lesson settings. The piano size, tuning and sensitivity are shared.'
        : 'If someone else plays here too, add a profile for them to keep your scores apart.'} A profile is only a name on this device, not an account: anyone using the device can open it.</p>
      {profiles.map((p) =>
        open?.id === p.id && open.to === 'rename'
          ? <NameForm key={p.id} label={`New name for ${p.name}`} start={p.name} id={p.id} save={(name) => renameProfile(p.id, name)} onClose={() => setOpen(null)} />
          : open?.id === p.id
            ? <Delete key={p.id} profile={p} onClose={() => setOpen(null)} />
            : (
              <div className="row wrap" key={p.id}>
                <span><strong>{p.name}</strong><small>{several && p.id === current && 'In use. '}{plural(p.runs, 'lesson')} finished</small></span>
                <span className="actions">
                  {p.id !== current && <button onClick={() => switchProfile(p.id)} disabled={paused} aria-label={`Use ${p.name}`}>Use</button>}
                  <button onClick={() => setOpen({ id: p.id, to: 'rename' })} disabled={paused} aria-label={`Rename ${p.name}`}>Rename</button>
                  {several && <button onClick={() => setOpen({ id: p.id, to: 'delete' })} disabled={paused} aria-label={`Delete ${p.name}`}>Delete</button>}
                </span>
              </div>
            ))}
      {adding
        ? <NameForm label="Name of the new profile" start="" save={addProfile} onClose={() => setAdding(false)} />
        : <div className="row"><span>New profile<small>Starts with no scores and the usual settings.</small></span><button onClick={() => setAdding(true)} disabled={paused}>Add profile</button></div>}
    </section>
  )
}

export function NameForm({ label, start, id, cancel = 'Cancel', save, onClose }: { label: string; start: string; id?: string; cancel?: string; save: (name: string) => boolean; onClose: () => void }) {
  const [text, setText] = useState(start)
  const [problem, setProblem] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const wrong = nameProblem(text, id) ?? (save(tidyName(text)) ? null : NOT_SAVED)
    if (wrong) setProblem(wrong)
    else onClose()
  }
  return (
    <form onSubmit={submit}>
      <div className="row wrap">
        <input type="text" aria-label={label} placeholder="Name" maxLength={LONGEST_NAME} autoComplete="off" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
        <span className="actions">
          <button type="button" onClick={onClose}>{cancel}</button>
          <button className="primary">Save</button>
        </span>
      </div>
      {problem && <p className="notice" role="alert">{problem}</p>}
    </form>
  )
}

function Delete({ profile, onClose }: { profile: ProfileInfo; onClose: () => void }) {
  const { save, status } = useBackup()
  return (
    <div className="row wrap" role="group" aria-label={`Delete ${profile.name}`}>
      <span><strong>Delete {profile.name}?</strong><small>All scores, charts and repeated mistakes of {profile.name} will be gone. This can't be undone, except from a backup.</small>
        <small role="status">{status}</small></span>
      <span className="actions">
        <button onClick={onClose} autoFocus>Cancel</button>
        <button onClick={() => void save()}>Back up first</button>
        <button className="primary" onClick={() => { deleteProfile(profile.id); onClose() }}>Delete {profile.name}</button>
      </span>
    </div>
  )
}
