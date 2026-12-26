import { useSyncExternalStore } from 'react'
import type { Lesson } from './music/lessons.ts'
import type { KeyName } from './music/signatures.ts'
import type { Everything, Saved } from './backup.ts'
import { addTime } from './practice-time.ts'
import { MOST_RUNS, percent, recordMistakes, recordStreaks, summarize, type Outcome } from './progress.ts'
import { shiftBackup } from './reminder.ts'
import { defaults, isRecord, isUnused, noProgress, readData, readProfile, split, tidyName, totalRuns, VERSION, type Data, type Device, type Profile } from './data.ts'

/**
 * What is saved: one entry for the device and one for each profile, so a save writes only one person's data. The list of
 * profiles is whichever entries exist. Two copies of the app may be open: each keeps to its own profile until it is switched
 * there, and hears about the other's saves through `storage` events.
 */
const DEVICE = 'piano-basics-device'
const PROFILE = 'piano-basics-profile-'
/** Everything was in this one entry before profiles existed. It is kept, so that going back to an older version of the app loses little. */
const OLD = 'piano-basics'
/** Always the same, so that two copies converting the old entry at once make one profile. */
const FIRST = 'first'
/** The first profile's name until the player chooses one. */
const UNNAMED = 'Player 1'
/** Set once the player has been asked for a name. It is about this device, so it isn't in backups. */
const ASKED = 'piano-basics-name-asked'

export interface ProfileInfo { id: string; name: string; created: number; runs: number; unused: boolean }

/** Null when there is no such entry, and undefined when it can't be read. */
function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return undefined
  }
}
function write(key: string, value: object) {
  try {
    localStorage.setItem(key, JSON.stringify({ version: VERSION, ...value }))
    return true
  } catch {
    return false
  }
}
function savedIds(): string[] {
  try {
    return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '').filter((k) => k.startsWith(PROFILE)).map((k) => k.slice(PROFILE.length))
  } catch {
    return []
  }
}
const describe = (id: string, { name, created, data }: Profile): ProfileInfo => ({ id, name, created, runs: totalRuns(data), unused: isUnused(data) })
const inOrder = (list: ProfileInfo[]) => [...list].sort((a, b) => a.created - b.created || (a.id < b.id ? -1 : 1))

let profiles: ProfileInfo[] = []
/** The profile this copy of the app is using. */
let current = FIRST
let data: Data = defaults
/** True when a later version of the app saved the data. Saving over it could lose what this version can't read. */
let locked = false

function load() {
  const saved = read(DEVICE)
  const device = readData(saved ?? {})
  const ids = savedIds()
  if (ids.length) {
    const all = ids.map((id) => ({ id, ...readProfile(read(PROFILE + id)) }))
    profiles = inOrder(all.map((p) => describe(p.id, p.profile)))
    const wanted = isRecord(saved) ? saved.current : undefined
    const chosen = all.find((p) => p.id === wanted) ?? all.find((p) => p.id === profiles[0].id)!
    current = chosen.id
    data = { ...split(device.data).device, ...chosen.profile.data }
    locked = device.newer || chosen.newer
    return
  }
  const old = read(OLD)
  const before = readData(old ?? {})
  data = saved ? { ...before.data, ...split(device.data).device } : before.data
  profiles = [describe(FIRST, { name: UNNAMED, created: Date.now(), data })]
  locked = device.newer || before.newer
  // The profile last: until it exists, this is tried again.
  if (old && !locked && saveDevice()) saveProfile()
}
const saveDevice = () => write(DEVICE, { current, ...split(data).device })
const saveProfile = () => {
  const { name, created } = profiles.find((p) => p.id === current)!
  return write(PROFILE + current, { name, created, ...split(data).personal })
}
load()

export const savingPaused = () => locked
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((f) => f())

const setInfo = (info: ProfileInfo) => { profiles = inOrder([...profiles.filter((p) => p.id !== info.id), info]) }
function set(next: Data) {
  data = next
  const { name, created, runs, unused } = profiles.find((p) => p.id === current)!
  const now = describe(current, { name, created, data })
  // Most changes are settings. The list stays the same object unless something in it changed.
  if (now.runs !== runs || now.unused !== unused) setInfo(now)
  tell()
}

export function update(change: Partial<Data>) {
  const next = { ...data, ...change }
  // Streaks earned with other labels showing, or none, say nothing about whether these are still needed.
  if (next.references !== data.references || next.showReferences !== data.showReferences) next.streaks = {}
  const isShared = (k: string) => Object.hasOwn(split(defaults).device, k)
  set(next)
  // Private browsing can refuse to save. Keep going without it.
  if (locked) return
  if (Object.keys(change).some(isShared) || read(DEVICE) === null) saveDevice()
  if (!Object.keys(change).every(isShared) || !savedIds().includes(current)) saveProfile()
}

// ---- Profiles

export const getProfiles = () => profiles
export const currentProfile = () => current
export const useProfiles = () => ({ profiles: useSyncExternalStore(subscribe, getProfiles), current: useSyncExternalStore(subscribe, currentProfile) })

let askedName = read(ASKED) !== null
/** Whether to ask who is playing: nobody has made a profile, and they haven't been asked before. */
export const shouldAskName = () => !locked && !askedName && profiles.length === 1 && profiles[0].name === UNNAMED
export const useShouldAskName = () => useSyncExternalStore(subscribe, shouldAskName)
/** Whatever the answer was, don't ask again. */
export function noteNameAsked() {
  askedName = true
  write(ASKED, {})
  tell()
}

/** Why this can't be the name of a profile, or null when it can. */
export function nameProblem(text: string, id?: string): string | null {
  const name = tidyName(text)
  if (!name) return 'Type a name first.'
  return profiles.some((p) => p.id !== id && p.name.toLowerCase() === name.toLowerCase()) ? `There is already a profile called ${name}.` : null
}
const freeName = (wanted: string, id?: string) => {
  let name = wanted
  for (let n = 2; nameProblem(name, id); n++) name = `${tidyName(wanted.slice(0, 26))} ${n}`
  return name
}
function freshStamp() {
  let created = Date.now()
  while (profiles.some((p) => p.created === created || p.id === created.toString(36))) created++
  return { created, id: created.toString(36) }
}

/** Never call it during a lesson: the run would go to the wrong person. */
export function switchProfile(id: string) {
  if (locked || id === current) return
  const entry = read(PROFILE + id)
  if (entry === null) return
  const { profile, newer } = readProfile(entry)
  current = id
  locked = newer
  data = { ...data, ...profile.data }
  setInfo(describe(id, profile))
  if (!locked) saveDevice()
  tell()
}

/** Each of these returns false, having changed nothing, when the browser won't save. */
export function addProfile(name: string): boolean {
  // The first profile isn't saved until something changes, and the list is made from what is saved.
  if (locked || !saveDevice() || !saveProfile()) return false
  const { id, created } = freshStamp()
  const profile = { name: tidyName(name), created, data: split(defaults).personal }
  if (!write(PROFILE + id, { name: profile.name, created, ...profile.data })) return false
  setInfo(describe(id, profile))
  tell()
  return true
}
export function renameProfile(id: string, name: string): boolean {
  if (locked) return false
  const saved = id === current ? undefined : readProfile(read(PROFILE + id))
  if (saved?.newer) return false
  if (!write(PROFILE + id, { name: tidyName(name), created: profiles.find((p) => p.id === id)!.created, ...(saved ? saved.profile.data : split(data).personal) })) return false
  setInfo({ ...profiles.find((p) => p.id === id)!, name: tidyName(name) })
  tell()
  return true
}
/** There is always at least one profile. */
export function deleteProfile(id: string) {
  const gone = profiles.find((p) => p.id === id)
  if (locked || !gone || profiles.length < 2) return
  if (id === current) switchProfile(profiles.find((p) => p.id !== id)!.id)
  if (id === current) return
  try {
    localStorage.removeItem(PROFILE + id)
  } catch {
    return
  }
  forgetOld()
  profiles = profiles.filter((p) => p.id !== id)
  shiftBackup(-gone.runs)
  tell()
}
/** Scores the player asked to remove shouldn't live on in the entry from before profiles. */
function forgetOld() {
  try {
    localStorage.removeItem(OLD)
  } catch { /* nothing is saved then */ }
}
export function clearProgress() {
  if (locked) return
  const before = totalRuns(data)
  update(noProgress)
  forgetOld()
  shiftBackup(-before)
}

/** Everyone's data, for a backup. */
export const everything = (): Everything => ({
  device: split(data).device,
  profiles: profiles.map(({ id, name, created }) => ({ name, created, data: id === current ? split(data).personal : readProfile(read(PROFILE + id)).profile.data })),
})
export const everyonesRuns = (list = profiles) => list.reduce((sum, p) => sum + p.runs, 0)

/** The profile that a saved one most likely belongs in, or null to add it as a new one. Never one with somebody else's progress. */
export const suggestPlace = (saved: Saved, list = profiles): string | null =>
  list.find((p) => p.created === saved.created)?.id ?? (list.length === 1 && list[0].unused ? list[0].id : null)

export interface Import { saved: Saved;
  /** The profile to replace. Null adds a new one. */
  into: string | null }
/** Bring in profiles from a backup, and the device's settings if given. If anything can't be saved, nothing changes and this returns false. */
export function importProfiles(imports: Import[], device?: Device): boolean {
  if (locked || (!savedIds().includes(current) && !saveProfile())) return false
  const undo = new Map<string, string | null>()
  const [listed, dataWas, runsWas] = [profiles, data, everyonesRuns()]
  const put = (key: string, value: object) => {
    if (!undo.has(key)) undo.set(key, localStorage.getItem(key))
    return write(key, value)
  }
  const ok = imports.every(({ saved, into }) => {
    const target = profiles.find((p) => p.id === into)
    const taken = profiles.some((p) => p !== target && p.created === saved.created)
    const stamp = freshStamp()
    const id = target?.id ?? stamp.id
    const keepsName = target && (!target.unused || !saved.name)
    const profile = {
      name: keepsName ? target.name : freeName(saved.name ?? 'From backup', target?.id),
      // Kept, so that a later backup of the same person is recognised.
      created: taken || saved.created === undefined ? target?.created ?? stamp.created : saved.created, data: saved.data,
    }
    if (!put(PROFILE + id, { name: profile.name, created: profile.created, ...profile.data })) return false
    setInfo(describe(id, profile))
    if (id === current) data = { ...data, ...profile.data }
    return true
  })
  if (ok && device) data = { ...data, ...device }
  if (!ok || !put(DEVICE, { current, ...split(data).device })) {
    // Removing first makes room for what was there before.
    for (const key of undo.keys()) localStorage.removeItem(key)
    for (const [key, was] of undo) if (was !== null) localStorage.setItem(key, was)
    profiles = listed
    data = dataWas
    return false
  }
  shiftBackup(everyonesRuns() - runsWas)
  tell()
  return true
}

/** Another copy of the app saved something. */
function follow({ key }: { key: string | null }) {
  if (key === DEVICE) {
    const { data: theirs, newer } = readData(read(DEVICE) ?? {})
    locked ||= newer
    data = { ...data, ...split(theirs).device }
  } else if (key?.startsWith(PROFILE)) {
    const id = key.slice(PROFILE.length)
    const entry = read(key)
    if (entry === null) {
      const others = profiles.filter((p) => p.id !== id)
      // Deleted while in use here. Screens that depend on the profile start again.
      if (id === current) {
        const next = others.find((p) => read(PROFILE + p.id) !== null)
        if (!next) return
        switchProfile(next.id)
      }
      profiles = others
    } else {
      const { profile, newer } = readProfile(entry)
      setInfo(describe(id, profile))
      if (id === current) {
        locked ||= newer
        data = { ...data, ...profile.data }
      }
    }
  } else return
  tell()
}
globalThis.addEventListener?.('storage', follow)

let asked = false
/**
 * Ask the browser not to clear the data. Some browsers show a question, so call this only
 * once there is something worth keeping.
 */
export function keepStorage() {
  if (asked) return
  asked = true
  void navigator.storage?.persist?.().catch(() => {})
}

export function subscribe(f: () => void) {
  listeners.add(f)
  return () => void listeners.delete(f)
}
export const getData = () => data
export const useData = () =>
  useSyncExternalStore(subscribe, getData)

export const FLOORS = { low: 0.003, normal: 0.0008, high: 0.0003 }

/** Save a finished run. `counts` is false for runs that shouldn't set a best score or join the progress charts. */
export function recordRun(lesson: Pick<Lesson, 'id' | 'clef' | 'byEar' | 'away'>, outcomes: Outcome[], counts: boolean, now = Date.now(), key?: KeyName) {
  const misses = { ...data.misses }
  // With help, a right answer doesn't prove the note was read, so only keep the misses.
  for (const { step, clean } of outcomes.filter((o) => !o.helped || !o.clean))
    for (const { midi: m } of step.notes) misses[m] = clean ? (misses[m] ?? 0) * 0.6 : Math.min(4, (misses[m] ?? 0) + 1.5)
  // Notes played by ear say nothing about reading. Naming a note doesn't show that its key can be found, so it can't settle a mistake
  // made at the piano, and the two are kept apart.
  const next: Partial<Data> = lesson.byEar || lesson.away ? {} : { misses, mistakes: recordMistakes(data.mistakes, lesson, outcomes), streaks: recordStreaks(data.streaks, lesson, outcomes, counts) }
  if (counts) {
    const { id } = lesson
    const run = summarize(outcomes, now, key)
    const old = data.lessons[id]
    next.lessons = { ...data.lessons, [id]: { best: Math.max(percent(run), old?.best ?? 0), runs: (old?.runs ?? 0) + 1 } }
    next.history = { ...data.history, [id]: [...(data.history[id] ?? []), run].slice(-MOST_RUNS) }
  }
  update(next)
}

/** Save some practice as it happens, because a phone may close the app without warning. */
export function recordPractice(lesson: string, ms: number, at = new Date()) {
  if (ms > 0) update(addTime(data, lesson, ms, at))
}
