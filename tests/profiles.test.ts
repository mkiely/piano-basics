import { beforeEach, expect, test, vi } from 'vitest'
import type { Saved } from '../src/backup.ts'
import { defaults, split } from '../src/data.ts'
import { note } from '../src/music/theory.ts'
import type { Outcome } from '../src/progress.ts'
import { fakeStorage } from './storage.ts'

let store: ReturnType<typeof fakeStorage>
beforeEach(() => {
  store = fakeStorage()
  vi.useFakeTimers({ now: 1_800_000_000_000 })
  return () => vi.useRealTimers()
})

/** Open a copy of the app. Saves in other copies reach it only through `hear`, as `storage` events do. */
const open = async () => {
  let listener = (_: { key: string | null }) => {}
  vi.stubGlobal('addEventListener', (_: string, f: typeof listener) => { listener = f })
  vi.resetModules()
  return { ...(await import('../src/store.ts')), hear: () => Object.keys(store.saved).forEach((key) => listener({ key })), hearOf: (key: string) => listener({ key }) }
}
type App = Awaited<ReturnType<typeof open>>
const names = (app: App) => app.getProfiles().map((p) => p.name)
const id = (app: App, name: string) => app.getProfiles().find((p) => p.name === name)!.id
const lesson = { id: 'treble', clef: 'treble' } as const
const run: Outcome[] = [{ step: { notes: [note('G4')] }, clean: true, ms: 1000, wrong: [], helped: false, skipped: false }]
const runs = (app: App) => Object.fromEntries(app.getProfiles().map((p) => [p.name, p.runs]))
/** Two people, with Anna playing. */
const family = async () => {
  const app = await open()
  app.renameProfile('first', 'Anna')
  app.addProfile('Ben')
  return app
}
const saved = (change: Partial<Saved> = {}): Saved => ({ name: 'Cleo', created: 5, data: { ...split(defaults).personal, lessons: { bass: { best: 70, runs: 4 } } }, ...change })

test('what was saved before profiles existed becomes the first one', async () => {
  store.saved['piano-basics'] = JSON.stringify({ version: 2, ...defaults, keys: 61, lowest: 36, theme: 'dark', lessons: { bass: { best: 90, runs: 2 } } })
  const app = await open()
  expect(app.getProfiles()).toMatchObject([{ name: 'Player 1', runs: 2 }])
  expect((await open()).getData()).toMatchObject({ keys: 61, theme: 'dark', lessons: { bass: { best: 90, runs: 2 } } })
  expect(Object.keys(store.saved).sort()).toEqual(['piano-basics', 'piano-basics-device', 'piano-basics-profile-first'])
  // Cleared progress must not come back from the old entry.
  app.clearProgress()
  expect(store.saved['piano-basics']).toBeUndefined()
})
test('converting is tried again when it could not be saved', async () => {
  store.saved['piano-basics'] = JSON.stringify({ version: 2, ...defaults, keys: 61, lowest: 36, lessons: { bass: { best: 90, runs: 2 } } })
  store.full = true
  expect(runs(await open())).toEqual({ 'Player 1': 2 })
  store.full = false
  expect((await open()).getData().keys).toBe(61)
  expect(Object.keys(store.saved)).toContain('piano-basics-profile-first')
})

test('each profile has its own scores and settings, and shares the piano', async () => {
  const app = await family()
  app.update({ theme: 'paper', keys: 49, lowest: 36 })
  app.recordRun(lesson, run, true)
  app.switchProfile(id(app, 'Ben'))
  expect(app.getData()).toEqual({ ...defaults, keys: 49, lowest: 36 })
  app.recordRun(lesson, run, true)
  app.recordRun(lesson, run, true)
  const again = await open()
  expect([again.currentProfile(), runs(again)]).toEqual([id(app, 'Ben'), { Anna: 1, Ben: 2 }])
  again.switchProfile('first')
  expect(again.getData()).toMatchObject({ theme: 'paper', keys: 49, lessons: { treble: { runs: 1 } } })
})

test('a run goes to the profile it was played in, whatever another copy does', async () => {
  const anna = await family()
  const ben = await open()
  ben.switchProfile(id(ben, 'Ben'))
  anna.hear()
  anna.recordRun(lesson, run, true)
  ben.hear()
  ben.recordRun(lesson, run, true)
  ben.recordRun(lesson, run, true)
  expect(runs(await open())).toEqual({ Anna: 1, Ben: 2 })
})
test('two copies on the same profile keep each other\'s runs', async () => {
  const one = await family()
  const two = await open()
  one.recordRun(lesson, run, true)
  two.hear()
  two.recordRun(lesson, run, true)
  expect(runs(await open())).toEqual({ Anna: 2, Ben: 0 })
})
test('a profile deleted in another copy is not saved again', async () => {
  const one = await family()
  const two = await open()
  const key = `piano-basics-profile-${one.currentProfile()}`
  two.switchProfile(id(two, 'Ben'))
  two.deleteProfile('first')
  one.hearOf(key)
  expect([names(one), one.currentProfile()]).toEqual([['Ben'], two.currentProfile()])
  one.recordRun(lesson, run, true)
  expect(runs(await open())).toEqual({ Ben: 1 })
})

test('names must be different', async () => {
  const app = await family()
  expect(app.nameProblem('  ')).toMatch(/Type a name/)
  expect(app.nameProblem(' anna ')).toMatch(/already/)
  expect(app.nameProblem('ANNA', 'first')).toBeNull()
  expect(app.nameProblem('Cleo')).toBeNull()
})
test('deleting keeps at least one profile, and moves on from the one in use', async () => {
  const app = await family()
  app.deleteProfile('first')
  expect([names(app), app.getData()]).toEqual([['Ben'], defaults])
  app.deleteProfile(id(app, 'Ben'))
  expect(names(await open())).toEqual(['Ben'])
})
test('nothing changes when the browser will not save', async () => {
  const app = await family()
  app.recordRun(lesson, run, true)
  const [before, list, data] = [{ ...store.saved }, app.getProfiles(), app.getData()]
  store.full = true
  expect([app.addProfile('Cleo'), app.renameProfile('first', 'Cleo')]).toEqual([false, false])
  store.full = false
  // Fails on the second profile, after the first was written.
  const { setItem } = localStorage
  let left = 1
  localStorage.setItem = (k, v) => { if (left-- === 0) throw new Error('QuotaExceededError'); setItem(k, v) }
  expect(app.importProfiles([{ saved: saved(), into: 'first' }, { saved: saved({ name: 'Dan', created: 6 }), into: null }], { ...split(defaults).device, keys: 25 })).toBe(false)
  expect([store.saved, app.getProfiles(), app.getData()]).toEqual([before, list, data])
})

test('importing one person leaves the others alone', async () => {
  const app = await family()
  app.recordRun(lesson, run, true)
  const ben = id(app, 'Ben')
  expect(app.importProfiles([{ saved: saved(), into: ben }])).toBe(true)
  // Replaced by hand, though Ben was unused, so the file's name comes too.
  expect(runs(app)).toEqual({ Anna: 1, Cleo: 4 })
  expect(app.importProfiles([{ saved: saved({ created: 6 }), into: null }, { saved: saved({ name: undefined, created: undefined }), into: null }])).toBe(true)
  expect(runs(await open())).toEqual({ Anna: 1, Cleo: 4, 'Cleo 2': 4, 'From backup': 4 })
})
test('importing over progress keeps the name, and brings in the piano only when asked', async () => {
  const app = await family()
  app.recordRun(lesson, run, true)
  app.importProfiles([{ saved: saved(), into: 'first' }])
  expect([runs(app), app.getData().keys]).toEqual([{ Anna: 4, Ben: 0 }, 88])
  app.importProfiles([], { ...split(defaults).device, keys: 61, lowest: 36 })
  expect((await open()).getData()).toMatchObject({ keys: 61, lessons: { bass: { runs: 4 } } })
})
test('a backup is matched to its own profile, never to somebody else with progress', async () => {
  const app = await open()
  expect(app.suggestPlace(saved())).toBe('first')
  app.recordRun(lesson, run, true)
  expect(app.suggestPlace(saved())).toBeNull()
  const [mine] = app.everything().profiles
  expect(app.suggestPlace(mine)).toBe('first')
  expect(app.suggestPlace({ data: mine.data })).toBeNull()
  app.importProfiles([{ saved: saved(), into: null }])
  expect(app.suggestPlace(saved())).toBe(id(app, 'Cleo'))
})
test('a backup holds everyone', async () => {
  const app = await family()
  app.switchProfile(id(app, 'Ben'))
  app.recordRun(lesson, run, true)
  expect(app.everything()).toMatchObject({ device: { keys: 88 }, profiles: [{ name: 'Anna', data: { lessons: {} } }, { name: 'Ben', data: { lessons: { treble: { runs: 1 } } } }] })
})

test('a new player is asked for a name once', async () => {
  const app = await open()
  expect(app.shouldAskName()).toBe(true)
  // Skipping it, even after playing under the automatic name.
  app.recordRun(lesson, run, true)
  expect((await open()).shouldAskName()).toBe(true)
  app.noteNameAsked()
  expect([app.shouldAskName(), (await open()).shouldAskName()]).toEqual([false, false])
})
test('naming the first profile keeps its scores, and nobody with a profile is asked', async () => {
  const app = await open()
  app.recordRun(lesson, run, true)
  app.renameProfile(app.currentProfile(), 'Anna')
  const again = await open()
  expect([again.shouldAskName(), runs(again)]).toEqual([false, { Anna: 1 }])
})
