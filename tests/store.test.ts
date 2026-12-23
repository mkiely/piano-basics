import { beforeEach, expect, test, vi } from 'vitest'
import { defaults, readData, VERSION } from '../src/data.ts'

let saved: Record<string, string>
let full: boolean
beforeEach(() => {
  saved = {}
  full = false
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => saved[k] ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('QuotaExceededError')
      saved[k] = v
    },
  })
})
/** Start the store afresh, as a page load does. */
const open = async (entry?: unknown) => {
  if (entry !== undefined) saved['piano-basics'] = typeof entry === 'string' ? entry : JSON.stringify(entry)
  vi.resetModules()
  return import('../src/store.ts')
}
const stored = () => JSON.parse(saved['piano-basics'])

// Exactly what the first published version saved.
const unversioned = {
  length: 40, showNames: true, keysOpen: true, tuningCents: -12, sensitivity: 'high',
  lessons: { 'five-finger': { best: 85, runs: 3 } }, misses: { 60: 1.5, 64: 0.54 },
}

test('data saved before versions existed is kept, then saved with a version', async () => {
  const store = await open(unversioned)
  expect(store.getData()).toEqual({ ...defaults, ...unversioned, theme: 'device' })
  store.update({ theme: 'dark' })
  expect(stored()).toEqual({ ...defaults, ...unversioned, theme: 'dark', version: VERSION })
  expect((await open()).getData()).toEqual({ ...defaults, ...unversioned, theme: 'dark' })
})

test('starts with the defaults when nothing usable is saved', async () => {
  expect((await open()).getData()).toEqual(defaults)
  for (const bad of ['{oops', 'null', '[]', '3']) expect((await open(bad)).getData()).toEqual(defaults)
})

test('replaces only the damaged values', () => {
  const { data, damaged } = readData({
    ...unversioned, theme: 'toString', length: 1e9, sensitivity: 3, tuningCents: null,
    lessons: { good: { best: 50, runs: 1 }, high: { best: 500, runs: 1 }, none: null, text: { best: '9', runs: 1 } },
    misses: { 60: 1, 61: 'x', 62: -1, C4: 1, 200: 1 },
  })
  expect(damaged).toBe(true)
  expect(data).toEqual({ ...defaults, showNames: true, keysOpen: true, lessons: { good: { best: 50, runs: 1 } }, misses: { 60: 1 } })
})

test('never saves over data from a newer version', async () => {
  const newer = { ...unversioned, version: VERSION + 1, metronome: 90 }
  const store = await open(newer)
  expect(store.savingPaused()).toBe(true)
  expect(store.getData().lessons).toEqual(unversioned.lessons)
  store.update({ length: 10 })
  expect(store.getData().length).toBe(10)
  expect(stored()).toEqual(newer)
})

test('replacing the data changes nothing when it cannot be saved', async () => {
  const store = await open(unversioned)
  const before = store.getData()
  full = true
  expect(store.replaceData(defaults)).toBe(false)
  expect(store.getData()).toBe(before)
  full = false
  expect(store.replaceData(defaults)).toBe(true)
  expect(store.getData()).toEqual(defaults)
  expect(stored()).toEqual({ ...defaults, version: VERSION })
})

test('finished lessons are saved', async () => {
  const store = await open(unversioned)
  store.recordRun('five-finger', [{ midis: [60], clean: true }, { midis: [62], clean: true }])
  expect(stored().lessons['five-finger']).toEqual({ best: 100, runs: 4 })
  expect(readData(stored())).toMatchObject({ damaged: false, data: store.getData() })
})
