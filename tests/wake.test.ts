import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keepAwake } from '../src/wake.ts'

let page: EventTarget & { hidden: boolean }
let allowed: boolean
let locks: EventTarget[]
let held: number
const request = vi.fn(async () => {
  if (!allowed) throw new DOMException('', 'NotAllowedError')
  held++
  const lock = Object.assign(new EventTarget(), { release: async () => { held--; lock.dispatchEvent(new Event('release')) } })
  locks.push(lock)
  return lock
})
const settle = () => new Promise((r) => setTimeout(r))
const send = async (type: string) => { page.dispatchEvent(new Event(type)); await settle() }
/** What the browser does by itself, as when the page is hidden. */
const lose = () => { held--; locks.at(-1)!.dispatchEvent(new Event('release')) }

beforeEach(() => {
  page = Object.assign(new EventTarget(), { hidden: false })
  ;[allowed, locks, held] = [true, [], 0]
  request.mockClear()
  vi.stubGlobal('document', page)
  vi.stubGlobal('navigator', { wakeLock: { request } })
})
afterEach(() => vi.unstubAllGlobals())

test('holds one lock until it is stopped', async () => {
  const stop = keepAwake(() => {})
  await settle()
  await send('click')
  expect([held, request.mock.calls.length]).toEqual([1, 1])
  stop()
  await send('click')
  expect([held, request.mock.calls.length]).toEqual([0, 1])
})
test('refused without a touch, it asks for one and then works', async () => {
  allowed = false
  const tap = vi.fn()
  keepAwake(tap)
  await settle()
  expect(tap).toHaveBeenLastCalledWith(true)
  allowed = true
  await send('touchend')
  expect(held).toBe(1)
  expect(tap).toHaveBeenLastCalledWith(false)
})
test('stops asking for a tap when a tap does not help, but still tries', async () => {
  allowed = false
  const tap = vi.fn()
  keepAwake(tap)
  await settle()
  await send('click')
  expect(tap).toHaveBeenLastCalledWith(false)
  allowed = true
  await send('click')
  expect(held).toBe(1)
})
test('takes the lock again when the page comes back', async () => {
  keepAwake(() => {})
  await settle()
  page.hidden = true
  lose()
  await send('visibilitychange')
  expect(held).toBe(0)
  page.hidden = false
  await send('visibilitychange')
  expect(held).toBe(1)
})
test('keeps trying by itself, without asking for a tap again', async () => {
  vi.useFakeTimers()
  const tap = vi.fn()
  const stop = keepAwake(tap)
  await vi.advanceTimersByTimeAsync(0)
  lose()
  expect(tap).toHaveBeenLastCalledWith(true)
  await vi.advanceTimersByTimeAsync(10_000)
  expect(held).toBe(1)
  expect(tap).toHaveBeenLastCalledWith(false)
  allowed = false
  lose()
  tap.mockClear()
  await vi.advanceTimersByTimeAsync(30_000)
  expect(tap).not.toHaveBeenCalled()
  stop()
  const asked = request.mock.calls.length
  await vi.advanceTimersByTimeAsync(30_000)
  expect(request.mock.calls.length).toBe(asked)
  vi.useRealTimers()
})
test('a lock that arrives after stopping is let go', async () => {
  keepAwake(() => {})()
  await settle()
  expect([request.mock.calls.length, held]).toEqual([1, 0])
})
test('does nothing where it is not supported', () => {
  vi.stubGlobal('navigator', {})
  expect(() => keepAwake(() => {})()).not.toThrow()
})
