import { afterEach, expect, test, vi } from 'vitest'
import { buildBackup, deliver, readBackup } from '../src/backup.ts'
import { VERSION, type Data } from '../src/data.ts'
import { lessons } from '../src/music/lessons.ts'
import { MOST_RUNS } from '../src/progress.ts'

const data: Data = {
  theme: 'paper', length: 40, showNames: true, showReferences: true, markRepeats: false, keysOpen: true, showFingers: true, sightKey: 'Bb', tuningCents: -12, sensitivity: 'high',
  keys: 37, lowest: 48, metronomeOn: true, tempo: 90, beatsPerBar: 3, accent: false, clickSound: false,
  lessons: { 'five-finger': { best: 85, runs: 3 } }, misses: { 60: 1.5, 64: 0.54 },
  history: { 'five-finger': [{ at: 1767600000000, steps: 20, clean: 17, ms: 2100 }, { at: 1767610000000, steps: 20, clean: 0, ms: null, key: 'F#m' }] },
  mistakes: {
    'treble:G4': { missed: 3, runs: 2, streak: 1, lessons: ['five-finger'], played: { E4: { times: 3, runs: 2 } } },
    'treble:B3 D4 G4': { label: 'G/B', missed: 1, runs: 1, streak: 0, lessons: ['inversions'], played: {} },
  },
}
const now = new Date(2026, 0, 5, 12)
const envelope = async () => JSON.parse(await buildBackup(data, now).text())
const read = (value: unknown) => readBackup(new Blob([typeof value === 'string' ? value : JSON.stringify(value)]))
afterEach(() => vi.unstubAllGlobals())

test('an exported file reads back to the same data', async () => {
  const file = buildBackup(data, now)
  expect(file.name).toBe('piano-basics-2026-01-05.json')
  expect(await readBackup(file)).toEqual({ ok: true, data, savedAt: now })
})

test('refuses files that are not backups', async () => {
  for (const other of ['', 'hello', 'null', '[]', '{}', { format: 'something-else' }, data, 'x'.repeat(1_000_001)])
    expect(await read(other)).toEqual({ ok: false, message: "This file isn't a Piano Basics backup. Nothing was changed." })
})

test('backups from before charts existed keep their scores', async () => {
  const good = await envelope()
  const { history: _, mistakes: __, markRepeats: ___, ...old } = good.data
  expect(await read({ ...good, data: { ...old, version: 1 } })).toMatchObject({ ok: true, data: { lessons: data.lessons, misses: data.misses, history: {}, mistakes: {}, markRepeats: true } })
})

test('a backup with full history for every lesson still fits', async () => {
  const runs = Array.from({ length: MOST_RUNS }, (_, i) => ({ at: 1767600000000 + i, steps: 40, clean: 38, ms: 12345 }))
  const full = { ...data, history: Object.fromEntries(lessons.map((l) => [l.id, runs])) }
  expect(await readBackup(buildBackup(full, now))).toMatchObject({ ok: true, data: full })
})

test('refuses backups from a newer version', async () => {
  const good = await envelope()
  for (const newer of [{ ...good, formatVersion: 2, data: 'unknown' }, { ...good, data: { ...good.data, version: VERSION + 1, theme: 'neon' } }])
    expect(await read(newer)).toMatchObject({ ok: false, message: expect.stringContaining('newer version') })
})

test('refuses damaged backups', async () => {
  const good = await envelope()
  const bad = [
    { ...good, savedAt: 'yesterday' }, { ...good, savedAt: undefined }, { ...good, formatVersion: undefined }, { ...good, data: undefined }, { ...good, data: [] }, { ...good, data: {} }, { ...good, data: { ...good.data, lessons: undefined } }, { ...good, data: { ...good.data, history: undefined } }, { ...good, data: { ...good.data, mistakes: undefined } },
    ...[{ version: 'one' }, { version: -1 }, { theme: 'neon' }, { length: 7 }, { tuningCents: '0' }, { keys: 50 }, { lowest: 49 }, { tempo: 0 }, { beatsPerBar: 2.5 }, { lessons: [] }, { lessons: { a: { best: 101, runs: 1 } } }, { misses: { 60: null } }, { sightKey: 'H' }, { history: { a: [{ at: 1, steps: 2, clean: 1, ms: null, key: 'G#' }] } }, { history: { a: [{ at: 1, steps: 2, clean: 3, ms: null }] } }, { mistakes: { G4: {} } }]
      .map((change) => ({ ...good, data: { ...good.data, ...change } })),
  ]
  for (const b of bad) expect(await read(b), JSON.stringify(b)).toMatchObject({ ok: false, message: expect.stringContaining('damaged') })
})

const browser = ({ coarse = true, share }: { coarse?: boolean; share?: () => Promise<void> }) => {
  const click = vi.fn()
  vi.stubGlobal('matchMedia', () => ({ matches: coarse }))
  vi.stubGlobal('navigator', share ? { canShare: () => true, share } : {})
  vi.stubGlobal('document', { createElement: () => ({ click }) })
  vi.stubGlobal('setTimeout', () => 0)
  return click
}
test('phones share the file, everything else downloads it', async () => {
  const file = buildBackup(data, now)
  const share = vi.fn(async () => {})
  let click = browser({ share })
  expect(await deliver(file)).toBe('shared')
  expect(share).toHaveBeenCalledWith({ files: [file] })
  expect(click).not.toHaveBeenCalled()

  click = browser({ share: async () => { throw new DOMException('', 'AbortError') } })
  expect(await deliver(file)).toBe('cancelled')
  expect(click).not.toHaveBeenCalled()

  for (const setup of [{ share: async () => { throw new DOMException('', 'NotAllowedError') } }, {}, { coarse: false, share }]) {
    click = browser(setup)
    expect(await deliver(file)).toBe('downloaded')
    expect(click).toHaveBeenCalledOnce()
  }
})
