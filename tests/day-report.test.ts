import { expect, test } from 'vitest'
import { dayReport, type Run } from '../src/progress.ts'

const now = new Date(2026, 0, 7, 18)
const run = (day: number, clean: number, key?: Run['key']): Run => ({ at: new Date(2026, 0, day, 9).getTime(), steps: 20, clean, ms: 1000, ...(key && { key }) })
const report = (history: Record<string, Run[]>, times: Record<string, number> = {}, played = 0) =>
  dayReport({ history, days: { '2026-01-06': { gone: 5 }, '2026-01-07': times }, lessons: Object.fromEntries(Object.entries(history).map(([id, runs]) => [id, { runs: played || runs.length }])) }, now)

test('covers only that day, the most time first', () => {
  expect(report({ bass: [run(6, 20)], treble: [run(7, 15), run(7, 12)] }, { broken: 900, treble: 500 })).toEqual([
    { id: 'broken', ms: 900, runs: 0, best: null, beaten: null },
    { id: 'treble', ms: 500, runs: 2, best: 75, beaten: null },
  ])
})
test('says when an earlier best was beaten', () => {
  expect(report({ bass: [run(5, 16), run(6, 14), run(7, 18)] })).toMatchObject([{ best: 90, beaten: 80 }])
  expect(report({ bass: [run(6, 18), run(7, 18)] })).toMatchObject([{ best: 90, beaten: null }])
})
test('compares a run only with others in its key', () => {
  expect(report({ s: [run(6, 10, 'G'), run(6, 19, 'C'), run(7, 14, 'G')] })).toMatchObject([{ key: 'G', best: 70, beaten: 50 }])
  expect(report({ s: [run(6, 10, 'C'), run(7, 14, 'G')] })).toMatchObject([{ beaten: null }])
})
test('claims nothing when some earlier runs are missing', () => {
  expect(report({ bass: [run(6, 10), run(7, 18)] }, {}, 9)).toMatchObject([{ best: 90, beaten: null }])
})
