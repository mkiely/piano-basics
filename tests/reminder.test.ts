import { expect, test, vi } from 'vitest'
import { lastBackup, noteBackup, reminder, shiftBackup } from '../src/reminder.ts'

const DAY = 24 * 60 * 60 * 1000
const now = new Date(2026, 5, 30).getTime()

test('waits for a few lessons before the first reminder', () => {
  expect(reminder(null, 4, now)).toBeNull()
  expect(reminder(null, 5, now)).toMatch(/5 lessons/)
})
test('reminds again only after two weeks and with something new', () => {
  expect(reminder({ at: now - 13 * DAY, runs: 5 }, 9, now)).toBeNull()
  expect(reminder({ at: now - 15 * DAY, runs: 5 }, 5, now)).toBeNull()
  expect(reminder({ at: now - 15 * DAY, runs: 5 }, 6, now)).toMatch(/^1 lesson finished/)
})
test('counts from zero after progress is cleared', () => {
  expect(reminder({ at: now - 15 * DAY, runs: 30 }, 0, now)).toBeNull()
  expect(reminder({ at: now - 15 * DAY, runs: 30 }, 3, now)).toMatch(/^3 lessons/)
})
test('remembers the last backup and ignores damaged records', () => {
  const saved: Record<string, string> = {}
  vi.stubGlobal('localStorage', { getItem: (k: string) => saved[k] ?? null, setItem: (k: string, v: string) => { saved[k] = v } })
  expect(lastBackup()).toBeNull()
  noteBackup(7, now)
  expect(lastBackup()).toEqual({ at: now, runs: 7 })
  shiftBackup(-3)
  expect(lastBackup()).toEqual({ at: now, runs: 4 })
  shiftBackup(-9)
  expect(lastBackup()).toEqual({ at: now, runs: 0 })
  for (const k in saved) saved[k] = '{"at":"x"}'
  expect(lastBackup()).toBeNull()
  vi.unstubAllGlobals()
})
