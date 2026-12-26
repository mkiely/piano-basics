import { useRef, useState, type ChangeEvent } from 'react'
import { readBackup, type Backup } from '../backup.ts'
import { split, totalRuns } from '../data.ts'
import { noteBackup } from '../reminder.ts'
import { everyonesRuns, getData, getProfiles, importProfiles, keepStorage, suggestPlace, useProfiles } from '../store.ts'
import { plural } from '../words.ts'
import { useBackup } from './useBackup.ts'

type Good = Extract<Backup, { ok: true }>
const longDate = (d: Date) => d.toLocaleDateString(undefined, { dateStyle: 'long' })

export function BackupControls() {
  const { save, status, setStatus, paused } = useBackup()
  const [problem, setProblem] = useState('')
  const [chosen, setChosen] = useState<Good | null>(null)
  const picker = useRef<HTMLInputElement>(null)

  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    setStatus('')
    setProblem('')
    setChosen(null)
    const backup = await readBackup(file)
    // Lets the same file be chosen again.
    input.value = ''
    if (backup.ok) setChosen(backup)
    else setProblem(backup.message)
  }

  return (
    <section>
      <h2>Backup</h2>
      <p>Your browser can clear saved data, for example after a long break. Keep a copy, or use one to move to another device.</p>
      <div className="row">
        <span>Export<small>Saves the scores, practice history and settings of everyone on this device to a file.</small></span>
        <button onClick={() => { setProblem(''); void save() }} disabled={paused}>Export backup</button>
      </div>
      <div className="row">
        <span>Import<small>Brings scores and settings back from a file. You choose where they go.</small></span>
        <button onClick={() => picker.current!.click()} disabled={paused}>Import backup</button>
        <input ref={picker} type="file" accept=".json,application/json" aria-label="Backup file" hidden onChange={open} />
      </div>
      {chosen && <Placement key={chosen.savedAt.getTime()} backup={chosen} onClose={(message) => { setChosen(null); setStatus(message) }} />}
      <p className={problem ? 'notice' : 'tip'} role="status">{problem || status}</p>
    </section>
  )
}

const [NEW, SKIP] = ['new', 'skip']

/** Asks where each profile in a file goes. */
function Placement({ backup, onClose }: { backup: Good; onClose: (message: string) => void }) {
  const { profiles } = useProfiles()
  const [places, setPlaces] = useState(() => {
    const used = new Set<string>()
    return backup.profiles.map((saved) => {
      const id = suggestPlace(saved)
      return id && !used.has(id) ? (used.add(id), id) : NEW
    })
  })
  // The usual piano size and tuning mean nobody has set them here.
  const [device, setDevice] = useState(() => {
    const { keys, lowest, tuningCents } = split(getData()).device
    return keys === 88 && lowest === 21 && tuningCents === 0
  })
  const [problem, setProblem] = useState('')
  const date = longDate(backup.savedAt)

  const submit = () => {
    const imports = backup.profiles.flatMap((saved, i) => (places[i] === SKIP ? [] : [{ saved, into: places[i] === NEW ? null : places[i] }]))
    const replaced = imports.flatMap(({ into }) => profiles.find((p) => p.id === into) ?? [])
    if (new Set(replaced).size < replaced.length) return setProblem('Two profiles from the file would replace the same one. Choose a different place for one of them.')
    if (!imports.length && !device) return onClose('')
    const losing = replaced.filter((p) => !p.unused).map((p) => p.name)
    if (losing.length && !confirm(`Replace all scores, practice history and settings of ${losing.join(' and ')} with the backup from ${date}? This can't be undone.`)) return
    if (!importProfiles(imports, device ? backup.device : undefined)) return setProblem("This browser wouldn't save the backup. Nothing was changed.")
    // When the file has every run there is, it counts as the latest backup.
    const inFile = imports.reduce((sum, { saved }) => sum + totalRuns(saved.data), 0)
    if (imports.length === getProfiles().length && inFile === everyonesRuns()) noteBackup(inFile, backup.savedAt.getTime())
    keepStorage()
    onClose(`Backup from ${date} imported.`)
  }

  return (
    <div role="group" aria-label={`Import the backup from ${date}`}>
      {backup.profiles.map((saved, i) => {
        const runs = totalRuns(saved.data)
        return (
          <label className="row wrap" key={i}>
            <span><strong>{saved.name ?? `Backup from ${date}`}</strong><small>{plural(runs, 'lesson')} finished{saved.name ? `, saved on ${date}` : ''}</small></span>
            <select value={places[i]} onChange={(e) => { setPlaces(places.map((p, at) => (at === i ? e.target.value : p))); setProblem('') }}>
              <option value={NEW}>Add as a new profile</option>
              {profiles.map((p) => <option key={p.id} value={p.id}>Replace {p.name}</option>)}
              <option value={SKIP}>Don't import</option>
            </select>
          </label>
        )
      })}
      <label className="row">
        <span>Piano and microphone settings<small>Also use the file's piano size, tuning and sensitivity on this device.</small></span>
        <input type="checkbox" checked={device} onChange={(e) => setDevice(e.target.checked)} />
      </label>
      {problem && <p className="notice" role="alert">{problem}</p>}
      <div className="actions">
        <button onClick={() => onClose('')}>Cancel</button>
        <button className="primary" onClick={submit}>Import</button>
      </div>
    </div>
  )
}
