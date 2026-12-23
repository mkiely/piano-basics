import { beforeEach, expect, test, vi } from 'vitest'
import { note } from '../src/music/theory.ts'
import { MOST_RUNS, type Outcome } from '../src/progress.ts'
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

const outcome = (name: string, change: Partial<Outcome> = {}): Outcome => ({ step: { notes: [note(name)] }, clean: true, ms: 2000, wrong: [], helped: false, skipped: false, ...change })
const fiveFinger = { id: 'five-finger', clef: 'treble' } as const

test('finished lessons are saved', async () => {
  const store = await open(unversioned)
  store.recordRun(fiveFinger, [outcome('C4'), outcome('D4')], true, 1000)
  expect(stored().lessons['five-finger']).toEqual({ best: 100, runs: 4 })
  expect(stored().history).toEqual({ 'five-finger': [{ at: 1000, steps: 2, clean: 2, ms: 2000 }] })
  expect(readData(stored())).toMatchObject({ damaged: false, data: store.getData() })
})
test('extra practice and runs with the keys showing only count towards mistakes', async () => {
  const store = await open(unversioned)
  store.recordRun(fiveFinger, [outcome('C4', { helped: true }), outcome('D4', { clean: false, helped: true, wrong: [note('E4')] })], false)
  expect(stored()).toMatchObject({ lessons: unversioned.lessons, history: {}, misses: { 60: 1.5, 62: 1.5 }, mistakes: { 'treble:D4': { missed: 1 } } })
  expect(readData(stored()).damaged).toBe(false)
})
test('remembers the key of a run that had a choice of one', async () => {
  const store = await open()
  store.recordRun({ id: 'sight-five', clef: 'treble' }, [outcome('F#4')], true, 1000, 'G')
  expect(readData(stored())).toMatchObject({ damaged: false, data: { history: { 'sight-five': [{ at: 1000, steps: 1, clean: 1, ms: 2000, key: 'G' }] } } })
})
test('keeps the latest 200 runs of a lesson', async () => {
  const store = await open()
  for (let i = 0; i < MOST_RUNS + 5; i++) store.recordRun(fiveFinger, [outcome('C4')], true, i)
  const runs = store.getData().history['five-finger']
  expect([runs.length, runs[0].at, store.getData().lessons['five-finger'].runs]).toEqual([MOST_RUNS, 5, MOST_RUNS + 5])
})
test('keeps the good runs and mistakes beside damaged ones', () => {
  const run = { at: 5, steps: 10, clean: 4, ms: null }
  const mistake = { missed: 2, runs: 1, streak: 4, lessons: ['bass'], played: { 'F#3': { times: 1, runs: 1 } } }
  const { data, damaged } = readData({
    version: VERSION,
    history: { bass: [run, null, { ...run, clean: 11 }, { ...run, steps: 0 }, { ...run, ms: -1 }, { ...run, at: 'now' }], gone: 'x' },
    mistakes: {
      'bass:G3': mistake, 'alto:G3': mistake, 'bass:H3': mistake, 'bass:G3 ': mistake, 'bass:A3': { ...mistake, streak: 5 }, 'bass:B3': { ...mistake, lessons: [1] },
      'bass:C3': { ...mistake, played: { X: { times: 1, runs: 1 } } }, 'bass:D3': { ...mistake, missed: 0 }, 'bass:E3': null,
    },
  })
  expect(damaged).toBe(true)
  expect(data).toEqual({ ...defaults, history: { bass: [run] }, mistakes: { 'bass:G3': mistake } })
})
