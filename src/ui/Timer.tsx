import { useEffect, useState } from 'react'
import { clockTime, dayOf, duration, spansFor, sumSpans, towardsGoal } from '../practice-time.ts'
import { useData, useProfiles } from '../store.ts'
import { addMinutes, millisecondsLeft, pauseTimer, restartTimer, startTimer, stopTimer, TIMER_CHOICES, useLive, useTimer } from '../timer.ts'
import { ClockIcon } from './icons.tsx'

/** The running time, for the header of every screen, and the panel it opens. */
export function Timer() {
  const data = useData()
  const { current } = useProfiles()
  const timer = useTimer(current)
  const live = useLive()
  const [, tick] = useState(0)
  useEffect(() => {
    if (!live) return
    const interval = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(interval)
  }, [live])

  const now = new Date()
  const recent = live?.pending() ?? 0
  const today = Object.values(data.days[dayOf(now)] ?? {}).reduce((sum, ms) => sum + ms, 0) + recent
  const time = timer ? clockTime(Math.ceil(millisecondsLeft(timer, recent) / 1000)) : clockTime(Math.floor(today / 1000))
  const state = timer?.paused ? 'paused' : live?.running() ? 'running' : 'waiting'
  const meaning = timer ? `left of ${timer.minutes} minutes${timer.paused ? ', paused' : ''}` : 'practised today'
  const week = sumSpans(Object.keys(data.practised).map((id) => spansFor(id, data, now))).week + recent
  return (
    <>
      <button className="timer" popoverTarget="timer" data-state={state} data-set={!!timer} aria-label={`Timer: ${time} ${meaning}`} title={`${time} ${meaning}`}>
        <ClockIcon /><span>{time}</span>
      </button>
      <div id="timer" className="panel" popover="auto" role="dialog" aria-label="Timer">
        <header>
          <h2>Timer</h2>
          <button popoverTarget="timer" popoverTargetAction="hide">Close</button>
        </header>
        <p className="clock"><strong>{time}</strong> {meaning}</p>
        <div className="actions" data-columns={timer ? 2 : 3}>
          {timer ? (
            <>
              <button className="primary" onClick={() => pauseTimer(!timer.paused)}>{timer.paused ? 'Resume' : 'Pause'}</button>
              <button onClick={() => addMinutes(5)}>+5 min</button>
              <button onClick={restartTimer}>Restart</button>
              <button onClick={stopTimer}>Stop</button>
            </>
          ) : TIMER_CHOICES.map((m) => <button key={m} onClick={() => startTimer(current, m)}>{m} min</button>)}
        </div>
        <footer>
          <p>Today {duration(today)}, this week {towardsGoal(week, data.weeklyGoal)}.<br />Time runs while a lesson is listening to you.</p>
          {/* Not in a lesson, which following it would end. */}
          {!live && <a href="#/time">All practice time</a>}
        </footer>
      </div>
    </>
  )
}
