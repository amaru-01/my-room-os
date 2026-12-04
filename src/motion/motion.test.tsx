import { act, fireEvent, render, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi, type Mock } from 'vitest'
import { ThemeProvider } from '../theme/ThemeContext'
import { circularReveal } from './circularReveal'
import { frameLoop } from './frameLoop'
import { springs, ease } from './springs'
import { useElevation } from './useElevation'
import { resolveMotionLevel, useMotionLevel } from './useMotionLevel'

/* ---------- springs ---------- */

test('spring and ease tokens match DESIGN §6.2', () => {
  expect(springs.snappy).toMatchObject({ stiffness: 520, damping: 34 })
  expect(springs.soft).toMatchObject({ stiffness: 260, damping: 28 })
  expect(springs.dial).toMatchObject({
    stiffness: 300,
    damping: 30,
    mass: 0.8,
  })
  expect(springs.heavy).toMatchObject({
    stiffness: 140,
    damping: 22,
    mass: 1.4,
  })
  expect(ease.light).toBe('cubic-bezier(.2,.8,.2,1)')
  expect(ease.powerDown).toBe('cubic-bezier(.6,0,.9,.4)')
})

/* ---------- motion level ---------- */

test.each([
  ['full', false, 'full'],
  ['full', true, 'calm'],
  ['calm', true, 'calm'],
  ['off', true, 'off'],
  ['off', false, 'off'],
  ['calm', false, 'calm'],
] as const)('resolveMotionLevel(%s, os=%s) = %s', (p, os, out) => {
  expect(resolveMotionLevel(p, os)).toBe(out)
})

test('useMotionLevel combines the stored pref with the OS reduced-motion query', () => {
  const real = window.matchMedia
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
  try {
    localStorage.clear()
    const wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>
    const { result } = renderHook(() => useMotionLevel(), { wrapper })
    expect(result.current).toBe('calm') // default pref 'full' + OS reduce
  } finally {
    window.matchMedia = real
  }
})

/* ---------- frame loop ---------- */

let rafQueue: Map<number, FrameRequestCallback>
let rafSpy: ReturnType<typeof vi.spyOn>
let nextId = 1

function flushFrame(t: number) {
  const due = [...rafQueue.values()]
  rafQueue.clear()
  for (const cb of due) cb(t)
}

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    get: () => hidden,
  })
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  rafQueue = new Map()
  rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    const id = nextId++
    rafQueue.set(id, cb)
    return id
  })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => void rafQueue.delete(id))
})

afterEach(() => {
  setHidden(false)
  vi.restoreAllMocks()
})

test('frameLoop: single rAF for many subscribers, unsubscribes cleanly', () => {
  const a = vi.fn()
  const b = vi.fn()
  const c = vi.fn()
  const offs = [frameLoop.add(a), frameLoop.add(b), frameLoop.add(c)]
  expect(rafSpy).toHaveBeenCalledTimes(1)
  expect(rafQueue.size).toBe(1)

  flushFrame(16)
  expect(a).toHaveBeenCalledWith(16, 0)
  expect(b).toHaveBeenCalledOnce()
  expect(c).toHaveBeenCalledOnce()
  expect(rafQueue.size).toBe(1) // one re-schedule for all

  flushFrame(32)
  expect(a).toHaveBeenLastCalledWith(32, 16)

  offs[1]()
  flushFrame(48)
  expect(b).toHaveBeenCalledTimes(2)
  expect(a).toHaveBeenCalledTimes(3)

  offs[0]()
  offs[2]()
  expect(rafQueue.size).toBe(0) // nothing left: loop stops
})

test('frameLoop: fps option throttles callback rate', () => {
  const fast = vi.fn()
  const slow = vi.fn()
  const offFast = frameLoop.add(fast)
  const offSlow = frameLoop.add(slow, { fps: 15 })
  for (let i = 1; i <= 60; i++) flushFrame(i * (1000 / 60))
  expect(fast).toHaveBeenCalledTimes(60)
  expect(slow.mock.calls.length).toBeGreaterThanOrEqual(14)
  expect(slow.mock.calls.length).toBeLessThanOrEqual(16)
  offFast()
  offSlow()
})

test('frameLoop pauses when document.hidden', () => {
  const cb = vi.fn()
  const off = frameLoop.add(cb)
  flushFrame(16)
  expect(cb).toHaveBeenCalledTimes(1)

  setHidden(true)
  expect(rafQueue.size).toBe(0) // pending frame cancelled
  flushFrame(32)
  expect(cb).toHaveBeenCalledTimes(1)

  setHidden(false)
  expect(rafQueue.size).toBe(1)
  flushFrame(5000)
  expect(cb).toHaveBeenLastCalledWith(5000, 0) // no giant dt after resume
  off()
})

/* ---------- circular reveal ---------- */

function setStartViewTransition(value: unknown) {
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    writable: true,
    value,
  })
}

afterEach(() => setStartViewTransition(undefined))

test('circularReveal falls back to sync update without the API', async () => {
  const update = vi.fn()
  await circularReveal(update, { x: 0, y: 0 }, { level: 'full' })
  expect(update).toHaveBeenCalledOnce()
})

test('circularReveal updates synchronously below full motion, even with the API', async () => {
  const start = vi.fn()
  setStartViewTransition(start)
  const update = vi.fn()
  await circularReveal(update, { x: 0, y: 0 }, { level: 'calm' })
  expect(update).toHaveBeenCalledOnce()
  expect(start).not.toHaveBeenCalled()
})

test('circularReveal skips running transition when re-invoked', async () => {
  const made: { skipTransition: Mock<() => void> }[] = []
  setStartViewTransition(
    vi.fn((cb: () => void) => {
      cb()
      let resolveFinished!: () => void
      const t = {
        ready: Promise.resolve(),
        finished: new Promise<void>((r) => (resolveFinished = r)),
        skipTransition: vi.fn(() => resolveFinished()),
      }
      made.push(t)
      return t
    }),
  )
  const animate = vi.fn(() => ({ finished: Promise.resolve() }))
  document.documentElement.animate = animate as unknown as Element['animate']

  const u1 = vi.fn()
  const u2 = vi.fn()
  const first = circularReveal(u1, { x: 10, y: 20 }, { level: 'full', durationMs: 600 })
  const second = circularReveal(u2, { x: 5, y: 5 }, { level: 'full' })

  expect(made).toHaveLength(2)
  expect(made[0].skipTransition).toHaveBeenCalledOnce()
  expect(made[1].skipTransition).not.toHaveBeenCalled()
  expect(u1).toHaveBeenCalledOnce()
  expect(u2).toHaveBeenCalledOnce()

  await first
  await vi.waitFor(() =>
    expect(animate).toHaveBeenCalledWith(
      {
        clipPath: ['circle(0px at 5px 5px)', expect.stringMatching(/^circle\(\d+(\.\d+)?px at 5px 5px\)$/)],
      },
      expect.objectContaining({
        pseudoElement: '::view-transition-new(root)',
        duration: 700,
      }),
    ),
  )
  // The skipped reveal never animates its clip.
  expect(animate).not.toHaveBeenCalledWith(
    expect.objectContaining({
      clipPath: expect.arrayContaining(['circle(0px at 10px 20px)']),
    }),
    expect.anything(),
  )

  made[1].skipTransition()
  await second
})

/* ---------- elevation ---------- */

function Pressable() {
  const { ref, style } = useElevation(1)
  return (
    <button ref={ref} style={style}>
      press
    </button>
  )
}

test('useElevation sinks on pointerdown and springs back on up/cancel', () => {
  const { getByRole } = render(<Pressable />)
  const btn = getByRole('button')
  expect(btn.style.getPropertyValue('--elev')).toBe('1')

  act(() => void fireEvent.pointerDown(btn))
  expect(btn.style.getPropertyValue('--elev')).toBe('-0.6')
  expect(btn).toHaveAttribute('data-pressed')

  act(() => void fireEvent.pointerUp(btn))
  expect(btn.style.getPropertyValue('--elev')).toBe('1')
  expect(btn).not.toHaveAttribute('data-pressed')

  act(() => void fireEvent.pointerDown(btn))
  act(() => void fireEvent.pointerCancel(btn))
  expect(btn.style.getPropertyValue('--elev')).toBe('1')
})
