import { act, render, renderHook, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createMockTransport } from './mockTransport'
import { RoomProvider } from './RoomProvider'
import type { RoomTransport } from './transport'
import { useConnection, useLedFrames, useRoomCommand, useRoomState } from './useRoomState'

let t: RoomTransport
beforeEach(() => {
  vi.useFakeTimers()
  t = createMockTransport({ random: () => 0 })
})
afterEach(() => {
  t.dispose()
  vi.useRealTimers()
})

const wrapper = ({ children }: { children: ReactNode }) => <RoomProvider transport={t}>{children}</RoomProvider>

test('useRoomState reads a slice and follows commands', () => {
  const { result } = renderHook(() => ({ b: useRoomState((s) => s.wled.brightness), send: useRoomCommand() }), { wrapper })
  expect(result.current.b).toBe(72)
  act(() => result.current.send({ type: 'wled/setBrightness', value: 30 }))
  expect(result.current.b).toBe(30)
})

test('a selector re-renders only when its slice changes', () => {
  const renders = vi.fn()
  function Desk() {
    const desk = useRoomState((s) => s.desk)
    renders()
    return <span>bias {desk.bias}</span>
  }
  render(<Desk />, { wrapper })
  expect(renders).toHaveBeenCalledTimes(1)

  act(() => t.send({ type: 'wled/setBrightness', value: 10 }))
  act(() => vi.advanceTimersByTime(2000)) // printer telemetry tick
  expect(renders).toHaveBeenCalledTimes(1)

  act(() => t.send({ type: 'desk/setBias', value: 12 }))
  expect(renders).toHaveBeenCalledTimes(2)
  expect(screen.getByText('bias 12')).toBeInTheDocument()
})

test('useRoomCommand is stable across renders', () => {
  const { result, rerender } = renderHook(() => useRoomCommand(), { wrapper })
  const first = result.current
  rerender()
  expect(result.current).toBe(first)
})

test('useConnection follows the transport status', () => {
  const { result } = renderHook(() => useConnection(), { wrapper })
  expect(result.current).toBe('connecting')
  act(() => vi.runOnlyPendingTimers())
  expect(result.current).toBe('online')
})

test('useLedFrames is null for the mock and the subscriber when offered', () => {
  expect(renderHook(() => useLedFrames(), { wrapper }).result.current).toBeNull()

  const unsub = vi.fn()
  const withLeds: RoomTransport = { ...t, subscribeLeds: vi.fn(() => unsub) }
  const leds = renderHook(() => useLedFrames(), {
    wrapper: ({ children }) => <RoomProvider transport={withLeds}>{children}</RoomProvider>,
  }).result.current
  expect(leds).not.toBeNull()
  const cb = () => {}
  expect(leds!(cb)).toBe(unsub)
  expect(withLeds.subscribeLeds).toHaveBeenCalledWith(cb)
})

test('hooks outside the provider throw', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => renderHook(() => useRoomCommand())).toThrow(/RoomProvider/)
})
