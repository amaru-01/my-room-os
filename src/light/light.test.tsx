import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createMockTransport } from '../room/mockTransport'
import { RoomProvider } from '../room/RoomProvider'
import type { RoomTransport } from '../room/transport'
import type { MotionPref } from '../theme/storage'
import { DEFAULT_APPEARANCE, STORAGE_KEY } from '../theme/storage'
import { ThemeProvider } from '../theme/ThemeContext'
import { AmbientSpill } from './AmbientSpill'
import { LedStrip } from './LedStrip'

let transport: RoomTransport

function renderAt(ui: ReactNode, motion: MotionPref, t: RoomTransport = transport) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...DEFAULT_APPEARANCE, motion }))
  return render(
    <ThemeProvider>
      <RoomProvider transport={t}>{ui}</RoomProvider>
    </ThemeProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  transport = createMockTransport({ tickMs: 1e9, connectMs: 1e9 })
})
afterEach(() => {
  transport.dispose()
  document.documentElement.removeAttribute('data-scheme')
  document.documentElement.removeAttribute('style')
})

test('LedStrip is a decorative canvas', () => {
  const { container } = renderAt(<LedStrip />, 'calm')
  const canvas = container.querySelector('canvas.led-strip')
  expect(canvas).toHaveAttribute('aria-hidden', 'true')
})

test('LedStrip subscribes to real frames when the transport streams them, and unsubscribes on unmount', () => {
  const off = vi.fn()
  const subscribeLeds = vi.fn((cb: (rgb: Uint8Array) => void) => {
    cb(new Uint8Array(30))
    return off
  })
  const streaming: RoomTransport = { ...transport, subscribeLeds }
  const { unmount } = renderAt(<LedStrip />, 'off', streaming)
  expect(subscribeLeds).toHaveBeenCalledTimes(1)
  unmount()
  expect(off).toHaveBeenCalledTimes(1)
})

test('AmbientSpill renders nothing when motion is off', () => {
  const { container } = renderAt(<AmbientSpill />, 'off')
  expect(container.querySelector('canvas')).toBeNull()
})

test('AmbientSpill is a decorative canvas at calm and full', () => {
  for (const m of ['calm', 'full'] as const) {
    const { container, unmount } = renderAt(<AmbientSpill />, m)
    expect(container.querySelector('canvas.ambient-spill')).toHaveAttribute('aria-hidden', 'true')
    unmount()
  }
})
