import { afterEach, expect, test, vi } from 'vitest'
import { buildBackup, deliver, readBackup } from '../src/backup.ts'
import { VERSION, type Data } from '../src/data.ts'

const data: Data = {
  theme: 'paper', length: 40, showNames: true, keysOpen: true, tuningCents: -12, sensitivity: 'high',
  keys: 37, lowest: 48, metronomeOn: true, tempo: 90, beatsPerBar: 3, accent: false, clickSound: false,
  lessons: { 'five-finger': { best: 85, runs: 3 } }, misses: { 60: 1.5, 64: 0.54 },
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

test('refuses backups from a newer version', async () => {
  const good = await envelope()
  for (const newer of [{ ...good, formatVersion: 2, data: 'unknown' }, { ...good, data: { ...good.data, version: VERSION + 1, theme: 'neon' } }])
    expect(await read(newer)).toMatchObject({ ok: false, message: expect.stringContaining('newer version') })
})

test('refuses damaged backups', async () => {
  const good = await envelope()
  const bad = [
    { ...good, savedAt: 'yesterday' }, { ...good, savedAt: undefined }, { ...good, formatVersion: undefined }, { ...good, data: undefined }, { ...good, data: [] }, { ...good, data: {} }, { ...good, data: { ...good.data, lessons: undefined } },
    ...[{ version: 'one' }, { version: -1 }, { theme: 'neon' }, { length: 7 }, { tuningCents: '0' }, { keys: 50 }, { lowest: 49 }, { tempo: 0 }, { beatsPerBar: 2.5 }, { lessons: [] }, { lessons: { a: { best: 101, runs: 1 } } }, { misses: { 60: null } }]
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
