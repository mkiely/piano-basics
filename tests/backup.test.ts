import { afterEach, expect, test, vi } from 'vitest'
import { buildBackup, deliver, readBackup } from '../src/backup.ts'
import { split, VERSION, type Data } from '../src/data.ts'
import { lessons } from '../src/music/lessons.ts'
import { MOST_RUNS } from '../src/progress.ts'

const data: Data = {
  theme: 'paper', length: 40, showNames: true, spellOut: false, showReferences: true, references: { treble: ['D4', 'B4'], bass: [] }, markRepeats: false, keysOpen: true, showFingers: true, sightKey: 'Bb', readAhead: true, scrolling: true, rhythm: 'eighths', weeklyGoal: 90, tuningCents: -12, sensitivity: 'high',
  keys: 37, lowest: 48, metronomeOn: true, tempo: 90, beatsPerBar: 3, accent: false, clickSound: false,
  lessons: { 'five-finger': { best: 85, runs: 3 } }, misses: { 60: 1.5, 64: 0.54 },
  history: { 'five-finger': [{ at: 1767600000000, steps: 20, clean: 17, ms: 2100, inTime: { kept: 12, of: 19, tempo: 72 } }, { at: 1767610000000, steps: 20, clean: 0, ms: null, key: 'F#m' }] },
  mistakes: {
    'treble:G4': { missed: 3, runs: 2, streak: 1, lessons: ['five-finger'], played: { E4: { times: 3, runs: 2 } } },
    'treble:B3 D4 G4': { label: 'G/B', missed: 1, runs: 1, streak: 0, lessons: ['inversions'], played: {} },
  },
  streaks: { 'treble:A4': 3, 'bass:F#3': 0 },
  practised: { 'five-finger': 600_000 }, days: { '2026-01-04': { 'five-finger': 240_000 } },
  tests: { 1: { at: 1767600000000, percent: 91, weak: [], passed: 1767600000000 }, 2: { at: 1767610000000, percent: 70, weak: ['alternating'] } },
}
const now = new Date(2026, 0, 5, 12)
const { device, personal } = split(data)
const anna = { name: 'Anna', created: 1767500000000, data: personal }
const all = { device, profiles: [anna, { name: 'Ben', created: 1767500000001, data: { ...personal, lessons: {}, theme: 'dark' as const } }] }
const envelope = async () => JSON.parse(await buildBackup(all, now).text())
/** What the app exported before it had profiles. */
const single = { format: 'piano-basics-backup', formatVersion: 1, savedAt: now.toISOString(), data: { version: 2, ...data } }
const read = (value: unknown) => readBackup(new Blob([typeof value === 'string' ? value : JSON.stringify(value)]))
afterEach(() => vi.unstubAllGlobals())

test('an exported file reads back to the same data', async () => {
  const file = buildBackup(all, now)
  expect(file.name).toBe('piano-basics-2026-01-05.json')
  expect(await readBackup(file)).toEqual({ ok: true, ...all, savedAt: now })
})

test('a file from before profiles existed holds one person without a name', async () => {
  expect(await read(single)).toEqual({ ok: true, device, profiles: [{ data: personal }], savedAt: now })
})

test('refuses files that are not backups', async () => {
  for (const other of ['', 'hello', 'null', '[]', '{}', { format: 'something-else' }, data, 'x'.repeat(1_000_001)])
    expect(await read(other)).toEqual({ ok: false, message: "This file isn't a Piano Basics backup. Nothing was changed." })
})

test('backups from before charts existed keep their scores', async () => {
  const { practised: ____, days: _____, history: _, mistakes: __, markRepeats: ___, ...old } = single.data
  expect(await read({ ...single, data: { ...old, version: 1 } })).toMatchObject({ ok: true, profiles: [{ data: { lessons: data.lessons, misses: data.misses, history: {}, mistakes: {}, markRepeats: true } }] })
})

test('a backup with full history for every lesson still fits', async () => {
  const runs = Array.from({ length: MOST_RUNS }, (_, i) => ({ at: 1767600000000 + i, steps: 40, clean: 38, ms: 12345, inTime: { kept: 38, of: 39, tempo: 120 } }))
  const full = { device, profiles: [{ ...anna, data: { ...personal, history: Object.fromEntries(lessons.map((l) => [l.id, runs])) } }] }
  expect(await readBackup(buildBackup(full, now))).toMatchObject({ ok: true, ...full })
})

test('refuses backups from a newer version', async () => {
  const good = await envelope()
  for (const newer of [
    { ...good, formatVersion: 3, profiles: 'unknown' }, { ...good, device: { ...good.device, version: VERSION + 1, keys: 97 } },
    { ...good, profiles: [good.profiles[0], { ...good.profiles[1], version: VERSION + 1, theme: 'neon' }] }, { ...single, data: { ...single.data, version: VERSION + 1, theme: 'neon' } },
  ])
    expect(await read(newer)).toMatchObject({ ok: false, message: expect.stringContaining('newer version') })
})

test('refuses damaged backups', async () => {
  const good = await envelope()
  const [first, second] = good.profiles
  const bad = [
    { ...good, savedAt: 'yesterday' }, { ...good, savedAt: undefined }, { ...good, formatVersion: undefined }, { ...good, profiles: undefined }, { ...good, profiles: [] }, { ...good, device: undefined }, { ...good, device: {} },
    ...[{}, [], null, { ...second, lessons: undefined }, { ...second, name: '' }, { ...second, name: ' Ben' }, { ...second, name: undefined }, { ...second, created: 'today' }].map((p) => ({ ...good, profiles: [first, p] })),
    ...[undefined, [], {}, { ...single.data, lessons: undefined }, { ...single.data, history: undefined }, { ...single.data, mistakes: undefined }, { ...single.data, version: 4, practised: undefined }].map((d) => ({ ...single, data: d })),
    ...[{ version: 'one' }, { version: -1 }, { theme: 'neon' }, { length: 7 }, { tuningCents: '0' }, { keys: 50 }, { lowest: 49 }, { tempo: 0 }, { beatsPerBar: 2.5 }, { lessons: [] }, { lessons: { a: { best: 101, runs: 1 } } }, { misses: { 60: null } }, { sightKey: 'H' }, { readAhead: 'yes' }, { rhythm: 'swing' }, { weeklyGoal: 45 }, { history: { a: [{ at: 1, steps: 2, clean: 1, ms: null, key: 'G#' }] } }, { history: { a: [{ at: 1, steps: 2, clean: 3, ms: null }] } }, { mistakes: { G4: {} } }, { practised: { bass: -1 } }, { days: { today: { bass: 1 } } }, { days: { '2026-01-04': { bass: 'x' } } }]
      .map((change) => ({ ...single, data: { ...single.data, ...change } })),
    ...[undefined, { 0: { at: 1, percent: 90, weak: [] } }, { 1: { at: 1, percent: 90 } }].map((tests) => ({ ...single, data: { ...single.data, version: 6, tests } })),
    ...[undefined, [], { A4: 1 }, { 'treble:C4 E4': 1 }, { 'treble:A4': 11 }, { 'treble:A4': -1 }].map((streaks) => ({ ...single, data: { ...single.data, version: 7, streaks } })),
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
  const file = buildBackup(all, now)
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
