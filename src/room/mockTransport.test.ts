import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { initialState } from './initialState'
import { createMockTransport } from './mockTransport'
import type { RoomTransport } from './transport'

let t: RoomTransport
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  t?.dispose()
  vi.useRealTimers()
})

/** random() = 0 → low end of every range. */
const low = () => 0

describe('send', () => {
  test('send updates the snapshot and notifies once', () => {
    t = createMockTransport({ random: low })
    const l = vi.fn()
    t.subscribe(l)
    t.send({ type: 'wled/setBrightness', value: 20 })
    expect(t.getSnapshot().wled.brightness).toBe(20)
    expect(l).toHaveBeenCalledTimes(1)
  })

  test('a no-op command keeps the snapshot and does not notify', () => {
    t = createMockTransport({ random: low })
    const before = t.getSnapshot()
    const l = vi.fn()
    t.subscribe(l)
    t.send({ type: 'wled/setBrightness', value: before.wled.brightness })
    expect(t.getSnapshot()).toBe(before)
    expect(l).not.toHaveBeenCalled()
  })

  test('unsubscribe stops notifications', () => {
    t = createMockTransport({ random: low })
    const l = vi.fn()
    t.subscribe(l)()
    t.send({ type: 'desk/setPower', on: false })
    expect(l).not.toHaveBeenCalled()
  })

  test('the mock has no LED frame stream', () => {
    t = createMockTransport()
    expect(t.subscribeLeds).toBeUndefined()
  })
})

describe('tick', () => {
  test('the tick advances progress and emits device telemetry', () => {
    t = createMockTransport({ tickMs: 1000, random: low })
    const l = vi.fn()
    t.subscribe(l)
    vi.advanceTimersByTime(1000)
    const s = t.getSnapshot()
    expect(s.printers.units[0]).toMatchObject({ status: 'printing', progress: 39, watts: 120 })
    expect(s.printers.units[1]).toMatchObject({ status: 'idle', watts: 4 })
    expect(s.lastChange.source).toBe('device')
    expect(l).toHaveBeenCalledTimes(1)
  })

  test('watts stay inside the ranges for random() near 1', () => {
    t = createMockTransport({ tickMs: 1000, random: () => 0.999 })
    vi.advanceTimersByTime(1000)
    const [p1, p2] = t.getSnapshot().printers.units
    expect(p1.watts).toBe(260)
    expect(p2.watts).toBe(9)
  })

  test('a print reaching 100 goes idle', () => {
    const initial = initialState()
    initial.printers.units[0] = { ...initial.printers.units[0], progress: 99 }
    t = createMockTransport({ tickMs: 1000, random: low, initial })
    vi.advanceTimersByTime(1000)
    expect(t.getSnapshot().printers.units[0]).toMatchObject({ status: 'idle', progress: null })
  })

  test('an off printer reports 0W', () => {
    t = createMockTransport({ tickMs: 1000, random: () => 0.5 })
    t.send({ type: 'printer/setPower', id: 'p2', on: false })
    vi.advanceTimersByTime(1000)
    expect(t.getSnapshot().printers.units[1]).toMatchObject({ status: 'off', watts: 0 })
  })

  test('default tick is 2000ms', () => {
    t = createMockTransport({ random: low })
    vi.advanceTimersByTime(1999)
    expect(t.getSnapshot().printers.units[0].progress).toBe(38)
    vi.advanceTimersByTime(1)
    expect(t.getSnapshot().printers.units[0].progress).toBe(39)
  })
})

describe('status and lifecycle', () => {
  test('connecting, then online', () => {
    t = createMockTransport()
    const l = vi.fn()
    t.subscribeStatus(l)
    expect(t.getStatus()).toBe('connecting')
    vi.runOnlyPendingTimers()
    expect(t.getStatus()).toBe('online')
    expect(l).toHaveBeenCalled()
  })

  test('dispose stops timers', () => {
    t = createMockTransport({ tickMs: 1000, random: low })
    const l = vi.fn()
    t.subscribe(l)
    t.dispose()
    vi.advanceTimersByTime(10_000)
    expect(l).not.toHaveBeenCalled()
    expect(t.getStatus()).toBe('offline')
    expect(vi.getTimerCount()).toBe(0)
  })
})
