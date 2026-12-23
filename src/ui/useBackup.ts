import { useState } from 'react'
import { buildBackup, deliver } from '../backup.ts'
import { lastBackup, noteBackup, reminder, totalRuns } from '../reminder.ts'
import { getData, keepStorage, savingPaused, useData } from '../store.ts'

const DELIVERED = {
  shared: 'Backup exported.',
  downloaded: 'Backup sent to your downloads.',
  cancelled: '',
}

/** Export the player's data, and say when it's time to. */
export function useBackup() {
  const data = useData()
  const [status, setStatus] = useState('')
  const paused = savingPaused()
  const save = async () => {
    setStatus('')
    const now = getData()
    const how = await deliver(buildBackup(now))
    if (how !== 'cancelled') noteBackup(totalRuns(now))
    setStatus(DELIVERED[how])
    keepStorage()
  }
  return { save, status, setStatus, paused, due: paused ? null : reminder(lastBackup(), totalRuns(data), Date.now()) }
}
