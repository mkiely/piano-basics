import { useState } from 'react'
import { buildBackup, deliver } from '../backup.ts'
import { lastBackup, noteBackup, reminder } from '../reminder.ts'
import { everyonesRuns, everything, keepStorage, savingPaused, useProfiles } from '../store.ts'

const DELIVERED = {
  shared: 'Backup exported.',
  downloaded: 'Backup sent to your downloads.',
  cancelled: '',
}

/** Export the data of everyone on this device, and say when it's time to. */
export function useBackup() {
  const { profiles } = useProfiles()
  const [status, setStatus] = useState('')
  const paused = savingPaused()
  const save = async () => {
    setStatus('')
    const runs = everyonesRuns()
    const how = await deliver(buildBackup(everything()))
    if (how !== 'cancelled') noteBackup(runs)
    setStatus(DELIVERED[how])
    keepStorage()
  }
  return { save, status, setStatus, paused, due: paused ? null : reminder(lastBackup(), everyonesRuns(profiles), Date.now()) }
}
