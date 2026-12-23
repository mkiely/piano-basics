import { useRef, useState, type ChangeEvent } from 'react'
import { readBackup } from '../backup.ts'
import { noteBackup, totalRuns } from '../reminder.ts'
import { keepStorage, replaceData } from '../store.ts'
import { useBackup } from './useBackup.ts'

export function BackupControls() {
  const { save, status, setStatus, paused } = useBackup()
  const [problem, setProblem] = useState('')
  const picker = useRef<HTMLInputElement>(null)

  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    setStatus('')
    setProblem('')
    const backup = await readBackup(file)
    // Lets the same file be chosen again.
    input.value = ''
    if (!backup.ok) return setProblem(backup.message)
    const date = backup.savedAt.toLocaleDateString(undefined, { dateStyle: 'long' })
    if (!confirm(`Replace all scores, practice history and settings on this device with the backup from ${date}? This can't be undone.`)) return
    if (!replaceData(backup.data)) return setProblem("This browser wouldn't save the backup. Nothing was changed.")
    noteBackup(totalRuns(backup.data), backup.savedAt.getTime())
    setStatus(`Backup from ${date} imported.`)
    keepStorage()
  }

  return (
    <section>
      <h2>Backup</h2>
      <p>Your browser can clear saved data, for example after a long break. Keep a copy, or use one to move to another device.</p>
      <div className="row">
        <span>Export<small>Saves your scores, practice history and settings to a file.</small></span>
        <button onClick={() => { setProblem(''); void save() }} disabled={paused}>Export backup</button>
      </div>
      <div className="row">
        <span>Import<small>Replaces everything saved on this device with a backup.</small></span>
        <button onClick={() => picker.current!.click()}>Import backup</button>
        <input ref={picker} type="file" accept=".json,application/json" aria-label="Backup file" hidden onChange={open} />
      </div>
      <p className={problem ? 'notice' : 'tip'} role="status">{problem || status}</p>
    </section>
  )
}
