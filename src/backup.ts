import { isRecord, readData, VERSION, type Data } from './data.ts'

const FORMAT = 'piano-basics-backup'
/** Version of the wrapper around the data. The data inside has its own `version`. */
const FORMAT_VERSION = 1
/** Real backups are a few kilobytes, and could reach about 1 MB with full history for every lesson. */
const MAX_BYTES = 5_000_000

export function buildBackup(data: Data, now = new Date()): File {
  const envelope = { format: FORMAT, formatVersion: FORMAT_VERSION, savedAt: now.toISOString(), data: { version: VERSION, ...data } }
  const pad = (n: number) => String(n).padStart(2, '0')
  const name = `piano-basics-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
  return new File([JSON.stringify(envelope, null, 2)], name, { type: 'application/json' })
}

export type Backup = { ok: true; data: Data; savedAt: Date } | { ok: false; message: string }
const refuse = (message: string): Backup => ({ ok: false, message: `${message} Nothing was changed.` })

/** Check a chosen file. Unlike loading, one unusable value refuses the whole file. */
export async function readBackup(file: Blob): Promise<Backup> {
  const notBackup = "This file isn't a Piano Basics backup."
  if (file.size > MAX_BYTES) return refuse(notBackup)
  let text: string
  try {
    text = await file.text()
  } catch {
    return refuse("The file couldn't be opened.")
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return refuse(notBackup)
  }
  if (!isRecord(value) || value.format !== FORMAT) return refuse(notBackup)
  const newer = 'This backup was made by a newer version of Piano Basics. Close and reopen the app to update it, then try again.'
  if (typeof value.formatVersion === 'number' && value.formatVersion > FORMAT_VERSION) return refuse(newer)
  const reading = readData(value.data)
  if (reading.newer) return refuse(newer)
  // A later setting may be missing, but these never are. Without this, a stripped file would wipe the scores.
  const always = ['version', 'lessons', 'misses', ...(isRecord(value.data) && Number(value.data.version) >= 2 ? ['history', 'mistakes'] : [])]
  const complete = isRecord(value.data) && always.every((k) => Object.hasOwn(value.data as object, k))
  const savedAt = new Date(typeof value.savedAt === 'string' ? value.savedAt : NaN)
  if (value.formatVersion !== FORMAT_VERSION || Number.isNaN(savedAt.getTime()) || reading.damaged || !complete) return refuse('This backup is damaged.')
  return { ok: true, data: reading.data, savedAt }
}

/**
 * Hand the file to the player. Call it straight from a tap, or the browser may refuse.
 * Phones and tablets get the share sheet, which can save to Files. Elsewhere it's a download.
 */
export async function deliver(file: File): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
      // Otherwise fall back to a download.
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  // Safari may still be reading it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'downloaded'
}
