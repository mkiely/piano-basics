/** Counting how long someone really practises. No browser APIs here. */

/** After this long with nothing played, the player has probably walked away. Working out a hard chord takes less. */
export const IDLE_MS = 60_000
/** How much of that silence still counts as practice. */
const KEEP_MS = 15_000

/**
 * Counts time up to the last thing played. The silence since then is added only once it ends, so nothing already saved ever
 * has to be taken back. Times are from `performance.now()`.
 */
export class ActiveTime {
  private last: number | null = null
  private earned = 0

  get running() { return this.last !== null }
  run(now: number) { this.last ??= now }
  /** Something was played or tapped. */
  active(now: number) {
    this.stop(now)
    this.last = now
  }
  /** Stops after a long silence. Returns the moment practice is taken to have ended, or null if it goes on. */
  idle(now: number): number | null {
    if (this.last === null || now - this.last < IDLE_MS) return null
    const end = this.last + KEEP_MS
    this.stop(now)
    return end
  }
  stop(now: number) {
    if (this.last === null) return
    const silence = now - this.last
    // The device may have slept, so `idle` wasn't always asked in time.
    this.earned += silence < IDLE_MS ? silence : KEEP_MS
    this.last = null
  }
  /** What `take` would give if the player stopped now, for showing time as it runs. */
  pending(now: number) { return this.earned + (this.last === null ? 0 : Math.min(now - this.last, IDLE_MS)) }
  /** What was counted since the last call, in whole milliseconds. */
  take(): number {
    const ms = Math.round(this.earned)
    this.earned = 0
    return ms
  }
}

/** Milliseconds by lesson. */
export type Times = Record<string, number>
/** Milliseconds by the player's own calendar day, such as "2026-01-05", and then by lesson. */
export type Days = Record<string, Times>
/** Older days stay in the all-time totals. */
export const MOST_DAYS = 400

const pad = (n: number) => String(n).padStart(2, '0')
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const isDay = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text)

const plus = (times: Times, lesson: string, ms: number): Times => ({ ...times, [lesson]: (times[lesson] ?? 0) + ms })
/** Time is saved in small pieces, each on the day it ended, so practice across midnight is split between the two days. */
export function addTime({ practised, days }: { practised: Times; days: Days }, lesson: string, ms: number, at: Date) {
  const day = dayOf(at)
  const all = { ...days, [day]: plus(days[day] ?? {}, lesson, ms) }
  return { practised: plus(practised, lesson, ms), days: Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-MOST_DAYS)) }
}

/** Weeks start on Monday. */
const mondayOf = (d: Date) => dayOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)))
/** On how many days this week there was any practice. */
export const daysThisWeek = (days: Days, now: Date) =>
  Object.entries(days).filter(([day, times]) => day >= mondayOf(now) && day <= dayOf(now) && Object.values(times).some((ms) => ms > 0)).length

export interface Spans { today: number; week: number; all: number }
/** Time in one lesson. */
export function spansFor(lesson: string, { practised, days }: { practised: Times; days: Days }, now: Date): Spans {
  const today = dayOf(now)
  const monday = mondayOf(now)
  const week = Object.entries(days).reduce((sum, [day, times]) => (day >= monday && day <= today ? sum + (times[lesson] ?? 0) : sum), 0)
  return { today: days[today]?.[lesson] ?? 0, week, all: practised[lesson] ?? 0 }
}
export const sumSpans = (list: Spans[]): Spans =>
  list.reduce((sum, s) => ({ today: sum.today + s.today, week: sum.week + s.week, all: sum.all + s.all }), { today: 0, week: 0, all: 0 })

/** Weekly goals to choose from, in minutes. By the week, because one missed day would break a daily streak. */
export const GOALS = [0, 30, 60, 90, 120, 180, 300]
/** This week's time beside the goal, such as "40 min of 1 h". */
export const towardsGoal = (week: number, goal: number) => (goal ? `${week > 0 ? duration(week) : 'none'} of ${duration(goal * 60_000)}` : duration(week))

export function duration(ms: number): string {
  if (ms <= 0) return '–'
  const minutes = Math.floor(ms / 60_000)
  if (!minutes) return 'under 1 min'
  const [h, m] = [Math.floor(minutes / 60), minutes % 60]
  return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ')
}

/** Whole seconds as a running clock, such as "4:05" or "1:00:00". */
export function clockTime(seconds: number): string {
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  return `${h ? `${h}:${pad(m)}` : m}:${pad(s)}`
}
