import { beforeEach, expect, test, vi } from 'vitest'
import { fakeStorage } from './storage.ts'
import { note } from '../src/music/theory.ts'
import { MOST_RUNS, type Outcome } from '../src/progress.ts'
import { defaults, readData, VERSION } from '../src/data.ts'

let store: ReturnType<typeof fakeStorage>
beforeEach(() => { store = fakeStorage() })
/** Start the app's store afresh, as a page load does. */
const open = async (entry?: unknown) => {
  if (entry !== undefined) store.saved['piano-basics'] = typeof entry === 'string' ? entry : JSON.stringify(entry)
  vi.resetModules()
  return import('../src/store.ts')
}
const DEVICE = 'piano-basics-device'
const FIRST = 'piano-basics-profile-first'
/** The device's entry and a profile's together, without what only the entries need. */
const stored = (profile = FIRST) => {
  const { current: _, ...device } = JSON.parse(store.saved[DEVICE])
  const { name: __, created: ___, ...personal } = JSON.parse(store.saved[profile])
  return { ...device, ...personal }
}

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
  const old = await open(newer)
  expect(old.savingPaused()).toBe(true)
  expect(old.getData().lessons).toEqual(unversioned.lessons)
  old.update({ length: 10 })
  expect(old.getData().length).toBe(10)
  expect(store.saved).toEqual({ 'piano-basics': JSON.stringify(newer) })

  delete store.saved['piano-basics']
  ;(await open()).update({ length: 40 })
  store.saved[FIRST] = JSON.stringify({ ...JSON.parse(store.saved[FIRST]), version: VERSION + 1 })
  const before = { ...store.saved }
  const app = await open()
  expect(app.savingPaused()).toBe(true)
  app.update({ length: 10, tempo: 100, keys: 61 })
  expect([app.addProfile('Ben'), app.renameProfile('first', 'Ben'), app.importProfiles([])]).toEqual([false, false, false])
  app.clearProgress()
  expect(store.saved).toEqual(before)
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
test('counts the runs in which a note was read right, until the labels change', async () => {
  const store = await open({ ...unversioned, version: 6 })
  expect(store.getData().streaks).toEqual({})
  store.recordRun(fiveFinger, [outcome('C4'), outcome('D4')], true)
  store.recordRun(fiveFinger, [outcome('C4'), outcome('D4', { clean: false })], false)
  expect(stored().streaks).toEqual({ 'treble:C4': 1, 'treble:D4': 0 })
  expect(readData(stored())).toMatchObject({ damaged: false, data: { streaks: { 'treble:C4': 1, 'treble:D4': 0 } } })
  store.update({ showNames: true })
  expect(stored().streaks).toEqual({ 'treble:C4': 1, 'treble:D4': 0 })
  store.update({ showReferences: true })
  expect(stored().streaks).toEqual({})
  store.recordRun(fiveFinger, [outcome('D4')], true)
  store.update({ references: { treble: ['C4'], bass: [] } })
  expect(stored().streaks).toEqual({})
  store.recordRun(fiveFinger, [outcome('D4')], true)
  store.clearProgress()
  expect(stored().streaks).toEqual({})
})
test('remembers the key of a run that had a choice of one', async () => {
  const store = await open()
  store.recordRun({ id: 'sight-five', clef: 'treble' }, [outcome('F#4')], true, 1000, 'G')
  expect(readData(stored())).toMatchObject({ damaged: false, data: { history: { 'sight-five': [{ at: 1000, steps: 1, clean: 1, ms: 2000, key: 'G' }] } } })
})
test('remembers how much of a run was in time', async () => {
  const store = await open()
  store.recordRun(fiveFinger, [outcome('C4', { ms: null, tempo: 60 }), outcome('D4', { ms: 1000, tempo: 60 }), outcome('E4', { tempo: 60 })], true, 1000)
  const run = { at: 1000, steps: 3, clean: 3, ms: 1500, inTime: { kept: 1, of: 2, tempo: 60 } }
  expect(readData(stored())).toMatchObject({ damaged: false, data: { history: { 'five-finger': [run] } } })
  for (const inTime of [null, { ...run.inTime, kept: 3 }, { ...run.inTime, of: 0 }, { ...run.inTime, tempo: 0 }])
    expect(readData({ version: VERSION, history: { bass: [{ ...run, inTime }] } })).toMatchObject({ damaged: true, data: { history: { bass: [] } } })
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
test('playing by ear is scored, but says nothing about reading', async () => {
  const store = await open(unversioned)
  const { misses, mistakes, streaks } = store.getData()
  store.recordRun({ id: 'echo', clef: 'treble', byEar: true }, [outcome('C4'), outcome('E4', { clean: false, wrong: [note('F4')] })], true, 5)
  expect(store.getData()).toMatchObject({ misses, mistakes, streaks })
  expect(store.getData().lessons.echo).toEqual({ best: 50, runs: 1 })
})
test('notes named away from the piano are scored, but leave the mistakes made at it alone', async () => {
  const store = await open(unversioned)
  const { misses, mistakes, streaks } = store.getData()
  store.recordRun({ id: 'name-treble', clef: 'treble', away: true }, [outcome('C4'), outcome('E4', { clean: false, wrong: [note('F4')] })], true, 5, 'G')
  expect(store.getData()).toMatchObject({ misses, mistakes, streaks })
  expect(store.getData().lessons['name-treble']).toEqual({ best: 50, runs: 1 })
  expect(store.getData().history['name-treble']).toMatchObject([{ key: 'G', clean: 1 }])
})
