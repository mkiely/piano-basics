import { beforeEach, describe, expect, test, vi } from 'vitest'
import { ActiveTime, addTime, clockTime, dayOf, daysThisWeek, duration, IDLE_MS, MOST_DAYS, spansFor, towardsGoal, type Days, type Times } from '../src/practice-time.ts'
import { fakeStorage } from './storage.ts'

const MIN = 60_000

describe('counting practice', () => {
  test('counts everything while notes keep coming', () => {
    const time = new ActiveTime()
    time.run(1000)
    for (let t = 1000; t <= 101_000; t += 20_000) time.active(t)
    expect(time.take()).toBe(100_000)
    expect(time.take()).toBe(0)
    time.stop(111_000)
    expect(time.take()).toBe(10_000)
  })
  test('a walk away keeps 15 seconds, and says when practice ended', () => {
    const time = new ActiveTime()
    time.run(0)
    time.active(5000)
    expect(time.idle(5000 + IDLE_MS - 1)).toBeNull()
    expect(time.idle(5000 + IDLE_MS)).toBe(20_000)
    expect([time.running, time.idle(900_000)]).toEqual([false, null])
    expect(time.take()).toBe(20_000)
    // The next note starts it again, without the time in between.
    time.active(900_000)
    time.stop(903_000)
    expect(time.take()).toBe(3000)
  })
  test('shows time as it runs, without counting it twice', () => {
    const time = new ActiveTime()
    time.run(0)
    time.active(4000)
    expect(time.pending(9000)).toBe(9000)
    expect([time.take(), time.pending(9000)]).toEqual([4000, 5000])
    time.idle(70_000)
    expect(time.pending(900_000)).toBe(15_000)
  })
  test('a device that slept does not add the night', () => {
    const time = new ActiveTime()
    time.run(0)
    time.active(8 * 60 * MIN)
    expect(time.take()).toBe(15_000)
  })
  test('starting or stopping twice changes nothing', () => {
    const time = new ActiveTime()
    time.run(0); time.run(5000); time.stop(10_000); time.stop(20_000)
    expect(time.take()).toBe(10_000)
  })
})

describe('totals', () => {
  const none: { practised: Times; days: Days } = { practised: {}, days: {} }
  // Wednesday 7 January 2026, in the player's own time zone.
  const now = new Date(2026, 0, 7, 12)
  test('are kept by day and lesson, split at midnight', () => {
    let t = addTime(none, 'bass', 5000, new Date(2026, 0, 6, 23, 59, 58))
    t = addTime(t, 'bass', 7000, new Date(2026, 0, 7, 0, 0, 5))
    expect(t).toEqual({ practised: { bass: 12_000 }, days: { '2026-01-06': { bass: 5000 }, '2026-01-07': { bass: 7000 } } })
  })
  test('for a week start on Monday, also across a new year', () => {
    const on = (...days: [number, number, number][]) => days.reduce((t, [y, m, d]) => addTime(t, 'bass', MIN, new Date(y, m, d, 9)), none)
    const t = on([2026, 0, 4], [2026, 0, 5], [2026, 0, 7], [2026, 0, 8])
    expect(spansFor('bass', t, now)).toEqual({ today: MIN, week: 2 * MIN, all: 4 * MIN })
    expect(spansFor('bass', on([2025, 11, 28], [2025, 11, 29], [2026, 0, 1]), new Date(2026, 0, 4, 22))).toEqual({ today: 0, week: 2 * MIN, all: 3 * MIN })
    expect(spansFor('treble', t, now)).toEqual({ today: 0, week: 0, all: 0 })
  })
  test('say on how many days there was practice this week', () => {
    const at = (...days: [number, number, number][]) => days.reduce((t, [y, m, d]) => addTime(t, 'bass', MIN, new Date(y, m, d, 9)), none).days
    expect(daysThisWeek(at([2026, 0, 4], [2026, 0, 5], [2026, 0, 5], [2026, 0, 7], [2026, 0, 8]), now)).toBe(2)
    expect(daysThisWeek({}, now)).toBe(0)
  })
  test('keep the latest days, and all the time', () => {
    let t = none
    for (let i = 0; i < MOST_DAYS + 3; i++) t = addTime(t, 'bass', 1, new Date(2026, 0, 1 + i))
    expect([Object.keys(t.days).length, Object.keys(t.days)[0], t.practised.bass]).toEqual([MOST_DAYS, dayOf(new Date(2026, 0, 4)), MOST_DAYS + 3])
  })
  test.each([[0, '–'], [59_999, 'under 1 min'], [MIN, '1 min'], [60 * MIN, '1 h'], [95 * MIN, '1 h 35 min']])('%i ms reads as %s', (ms, text) => expect(duration(ms)).toBe(text))
})

test.each([[0, '0:00'], [65, '1:05'], [3599, '59:59'], [3600, '1:00:00'], [3725, '1:02:05']])('%i seconds read as %s', (s, text) => expect(clockTime(s)).toBe(text))

describe('saving and the timer', () => {
  beforeEach(() => {
    const store = fakeStorage()
    vi.stubGlobal('sessionStorage', localStorage)
    vi.resetModules()
    return () => { store.saved = {}; vi.unstubAllGlobals() }
  })
  test('practice is saved for the profile, and cleared with its progress', async () => {
    const store = await import('../src/store.ts')
    store.recordPractice('bass', 5000, new Date(2026, 0, 7))
    store.recordPractice('bass', 0)
    vi.resetModules()
    const again = await import('../src/store.ts')
    expect(again.getData()).toMatchObject({ practised: { bass: 5000 }, days: { '2026-01-07': { bass: 5000 } } })
    expect(again.getProfiles()[0].unused).toBe(false)
    again.clearProgress()
    expect(again.getData()).toMatchObject({ practised: {}, days: {} })
  })
  test('the timer counts only practice by the player who set it, and survives a reload', async () => {
    const timer = await import('../src/timer.ts')
    timer.startTimer('anna', 10)
    timer.runTimer('anna', 4.5 * MIN)
    timer.runTimer('ben', 5 * MIN)
    expect([timer.millisecondsLeft(timer.getTimer('anna')!), timer.getTimer('ben')]).toEqual([5.5 * MIN, null])
    vi.resetModules()
    const again = await import('../src/timer.ts')
    again.runTimer('anna', 6 * MIN)
    expect(again.millisecondsLeft(again.getTimer('anna')!)).toBe(0)
    again.stopTimer()
    expect(again.getTimer('anna')).toBeNull()
  })
  test('the timer can be paused, given more time and restarted, during a lesson too', async () => {
    const { startTimer, runTimer, pauseTimer, addMinutes, restartTimer, getTimer, millisecondsLeft, setLive } = await import('../src/timer.ts')
    const left = (pending?: number) => millisecondsLeft(getTimer('anna')!, pending) / MIN
    let pending = 0
    setLive({ pending: () => pending, running: () => true, flush: () => { runTimer('anna', pending); pending = 0 } })
    startTimer('anna', 10)
    pending = 2 * MIN
    expect(left(pending)).toBe(8)
    // What came before the pause counts, and nothing during it.
    pauseTimer(true)
    runTimer('anna', 3 * MIN)
    expect([left(), left(MIN)]).toEqual([8, 8])
    pending = MIN
    pauseTimer(false)
    expect(left()).toBe(8)
    runTimer('anna', 9 * MIN)
    expect(left()).toBe(0)
    addMinutes(5)
    expect(left()).toBe(5)
    restartTimer()
    expect(left()).toBe(15)
  })
})

test('says how far along the weekly goal is', () => {
  expect([towardsGoal(40 * MIN, 60), towardsGoal(0, 90), towardsGoal(40 * MIN, 0)]).toEqual(['40 min of 1 h', 'none of 1 h 30 min', '40 min'])
})
