import { afterEach, expect, test, vi } from 'vitest'
import { describeJudged, judge, makeRhythm, rhythmKinds, strikes, typicalDelay } from '../src/music/tapping.ts'
import { fraction } from '../src/music/rhythm.ts'
import { getDelay, saveDelay } from '../src/timing-delay.ts'
import { rng } from './piano.ts'
import { fakeStorage } from './storage.ts'

afterEach(() => vi.unstubAllGlobals())

test('every bar is full, and every rhythm starts on a note and shows what it is for', () => {
  for (const kind of rhythmKinds) {
    for (const bar of [...kind.bars, ...kind.endings]) expect(bar.reduce((sum, l) => sum + fraction(l) * 4, 0), `${kind.id} ${bar}`).toBe(kind.beatsPerBar)
    for (let seed = 0; seed < 100; seed++) {
      const bars = makeRhythm(kind, rng(seed))
      expect(bars.length).toBe(4)
      expect(bars[0][0].endsWith('r')).toBe(false)
      expect(bars.flat().some((l) => kind.shows.includes(l))).toBe(true)
    }
  }
})
test('rests pass time but are not struck', () => {
  expect(strikes([['q', 'qr', 'q'], ['h', 'qr'], ['8', '8', 'hd']])).toEqual([0, 2, 3, 6, 6.5, 7])
})

const DUE = [1, 2, 2.5, 3, 5]
test('marks each note by how far from the beat it was', () => {
  expect(judge(DUE, [1.05, 1.85, 2.65, 3, 4.95], 6)).toEqual({ marks: ['good', 'early', 'late', 'good', 'good'], extra: 0 })
})
test('a missing note is known only once its time has passed', () => {
  expect(judge(DUE, [1], 2.2).marks).toEqual(['good', undefined, undefined, undefined, undefined])
  expect(judge(DUE, [1], 2.26).marks).toEqual(['good', 'missed', undefined, undefined, undefined])
  expect(judge([1, 1.25], [], 1.13).marks).toEqual(['missed', undefined])
})
test('counts taps in rests and double taps, but not ones before the music', () => {
  expect(judge(DUE, [0.2, 1, 1.15, 2, 2.5, 3, 4, 5], 6)).toEqual({ marks: DUE.map(() => 'good'), extra: 2 })
})
test('one missed note does not upset the others', () => {
  expect(judge(DUE, [1, 2.5, 3, 5], 6).marks).toEqual(['good', 'missed', 'good', 'good', 'good'])
})
test('describes a run', () => {
  expect(describeJudged({ marks: ['good', 'good'], extra: 0 })).toBe('All 2 in time!')
  expect(describeJudged({ marks: ['good', 'late', 'missed'], extra: 1 })).toBe('1 of 3 in time. 1 late, 1 missed, 1 extra.')
})

const BEATS = [0, 1, 2, 3, 4, 5, 6, 7]
test('learns the usual delay, whatever a few stray taps do', () => {
  expect(typicalDelay(BEATS, BEATS.map((b, i) => b + 0.2 + (i % 2) * 0.02))).toBeCloseTo(0.21, 1)
  expect(typicalDelay(BEATS, BEATS.slice(1).map((b, i) => b - 0.03 + (i === 3 ? 0.3 : 0)))).toBeCloseTo(-0.03)
})
test('learns nothing from too few taps, or ones that wander', () => {
  expect(typicalDelay(BEATS, [])).toBeNull()
  expect(typicalDelay(BEATS, BEATS.slice(4).map((b) => b + 0.1))).toBeNull()
  expect(typicalDelay(BEATS, BEATS.map((b, i) => b + i * 0.07))).toBeNull()
})
test('keeps the delay on the device, and ignores a damaged one', () => {
  const store = fakeStorage()
  expect(getDelay()).toBeNull()
  saveDelay(0.12)
  expect(getDelay()).toBe(0.12)
  store.saved['piano-basics-delay'] = '9'
  expect(getDelay()).toBeNull()
  store.saved['piano-basics-delay'] = '{'
  expect(getDelay()).toBeNull()
})
