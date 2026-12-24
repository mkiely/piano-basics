import { isRecord, readData, readProfile, split, VERSION, type Device, type Profile } from './data.ts'

const FORMAT = 'piano-basics-backup'
/** Version of the wrapper around the data. 1 held one person's data, with no profile. The data inside has its own `version`. */
const FORMAT_VERSION = 2
/** Real backups are a few kilobytes. Browsers save about 5 MB for a site, which takes up to 2.5 times as much room here. */
const MAX_BYTES = 20_000_000

/** Everything saved on a device. */
export interface Everything { device: Device; profiles: Profile[] }

export function buildBackup({ device, profiles }: Everything, now = new Date()): File {
  const envelope = {
    format: FORMAT, formatVersion: FORMAT_VERSION, savedAt: now.toISOString(),
    device: { version: VERSION, ...device }, profiles: profiles.map(({ name, created, data }) => ({ version: VERSION, name, created, ...data })),
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  const name = `piano-basics-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
  return new File([JSON.stringify(envelope, null, 2)], name, { type: 'application/json' })
}

/** A profile in a file. Files from before profiles existed don't say whose they are. */
export type Saved = Omit<Profile, 'name' | 'created'> & Partial<Profile>
export type Backup = { ok: true; device: Device; profiles: Saved[]; savedAt: Date } | { ok: false; message: string }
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
  const { formatVersion } = value
  const newer = 'This backup was made by a newer version of Piano Basics. Close and reopen the app to update it, then try again.'
  if (typeof formatVersion === 'number' && formatVersion > FORMAT_VERSION) return refuse(newer)
  const damaged = 'This backup is damaged.'
  const savedAt = new Date(typeof value.savedAt === 'string' ? value.savedAt : NaN)
  if ((formatVersion !== 1 && formatVersion !== FORMAT_VERSION) || Number.isNaN(savedAt.getTime())) return refuse(damaged)

  const [device, people] = formatVersion === 1 ? [value.data, [value.data]] : [value.device, value.profiles]
  if (!Array.isArray(people) || !people.length) return refuse(damaged)
  const shared = readData(device)
  const read = people.map((p) => {
    if (formatVersion !== 1) return readProfile(p)
    const { data, ...rest } = readData(p)
    return { ...rest, profile: { data: split(data).personal } }
  })
  if ([shared, ...read].some((r) => r.newer)) return refuse(newer)
  const complete = isRecord(device) && Object.hasOwn(device, 'version') && people.every(isComplete)
  if ([shared, ...read].some((r) => r.damaged) || !complete) return refuse(damaged)
  return { ok: true, device: split(shared.data).device, profiles: read.map((r) => r.profile), savedAt }
}

/** A later setting may be missing, but these never are. Without this, a stripped file would wipe the scores. */
function isComplete(data: unknown) {
  const always = ['version', 'lessons', 'misses', ...(isRecord(data) && Number(data.version) >= 2 ? ['history', 'mistakes'] : []),
    ...(isRecord(data) && Number(data.version) >= 4 ? ['practised', 'days'] : []),
    ...(isRecord(data) && Number(data.version) >= 6 ? ['tests'] : []),
    ...(isRecord(data) && Number(data.version) >= 7 ? ['streaks'] : [])]
  return isRecord(data) && always.every((k) => Object.hasOwn(data, k))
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
