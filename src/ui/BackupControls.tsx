import { useRef, useState, type ChangeEvent } from 'react'
import { buildBackup, deliver, readBackup } from '../backup.ts'
import { getData, keepStorage, replaceData, savingPaused } from '../store.ts'

const DELIVERED = {
  shared: 'Backup exported.',
  downloaded: 'Backup sent to your downloads.',
  cancelled: '',
}

export function BackupControls() {
  const [status, setStatus] = useState({ text: '', bad: false })
  const picker = useRef<HTMLInputElement>(null)

  const save = async () => {
    setStatus({ text: '', bad: false })
    const how = await deliver(buildBackup(getData()))
    setStatus({ text: DELIVERED[how], bad: false })
    keepStorage()
  }

  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    setStatus({ text: '', bad: false })
    const backup = await readBackup(file)
    // Lets the same file be chosen again.
    input.value = ''
    if (!backup.ok) return setStatus({ text: backup.message, bad: true })
    const date = backup.savedAt.toLocaleDateString(undefined, { dateStyle: 'long' })
    if (!confirm(`Replace all scores, practice history and settings on this device with the backup from ${date}? This can't be undone.`)) return
    if (!replaceData(backup.data)) return setStatus({ text: "This browser wouldn't save the backup. Nothing was changed.", bad: true })
    setStatus({ text: `Backup from ${date} imported.`, bad: false })
    keepStorage()
  }

  return (
    <section>
      <h2>Backup</h2>
      <p>Your browser can clear saved data, for example after a long break. Keep a copy, or use one to move to another device.</p>
      <div className="row">
        <span>Export<small>Saves your scores, practice history and settings to a file.</small></span>
        <button onClick={save} disabled={savingPaused()}>Export backup</button>
      </div>
      <div className="row">
        <span>Import<small>Replaces everything saved on this device with a backup.</small></span>
        <button onClick={() => picker.current!.click()}>Import backup</button>
        <input ref={picker} type="file" accept=".json,application/json" aria-label="Backup file" hidden onChange={open} />
      </div>
      <p className={status.bad ? 'notice' : 'tip'} role="status">{status.text}</p>
    </section>
  )
}
