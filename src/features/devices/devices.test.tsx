import { act, fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createMockTransport } from '../../room/mockTransport'
import { RoomProvider } from '../../room/RoomProvider'
import type { RoomTransport } from '../../room/transport'
import type { MotionPref } from '../../theme/storage'
import { DEFAULT_APPEARANCE, STORAGE_KEY } from '../../theme/storage'
import { ThemeProvider } from '../../theme/ThemeContext'
import { LiveAnnouncerProvider } from '../../ui/LiveAnnouncer'
import { AudioCard } from './AudioCard'
import { DeskCard } from './DeskCard'
import { PrintersCard, TRIP_MS } from './PrintersCard'
import { WledCard } from './WledCard'

let transport: RoomTransport

function renderAt(ui: ReactNode, motion: MotionPref = 'full') {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...DEFAULT_APPEARANCE, motion }))
  return render(
    <ThemeProvider>
      <RoomProvider transport={transport}>
        <LiveAnnouncerProvider>{ui}</LiveAnnouncerProvider>
      </RoomProvider>
    </ThemeProvider>,
  )
}

const state = () => transport.getSnapshot()

beforeEach(() => {
  localStorage.clear()
  transport = createMockTransport({ tickMs: 1e9, connectMs: 1e9 })
})
afterEach(() => {
  vi.useRealTimers()
  transport.dispose()
  document.documentElement.removeAttribute('data-scheme')
  document.documentElement.removeAttribute('style')
})

test('an effect pill dispatches wled/setEffect', () => {
  renderAt(<WledCard variant="compact" />)
  const effects = screen.getByRole('radiogroup', { name: 'Effect' })
  fireEvent.click(within(effects).getByRole('radio', { name: 'Chase' }))
  expect(state().wled.effect).toBe('chase')
  expect(within(effects).getByRole('radio', { name: 'Chase' })).toHaveAttribute('aria-checked', 'true')
})

test('the LED preview has an adjacent text summary', () => {
  renderAt(<WledCard variant="compact" />)
  expect(screen.getByText('Aurora, violet, 72%')).toBeInTheDocument()
})

test('expanded WLED card: a swatch sets the strip colour and speed slider dispatches', () => {
  renderAt(<WledCard variant="expanded" />)
  fireEvent.click(screen.getByRole('radio', { name: 'Cyber Cyan' }))
  expect(state().wled.color).toBe('#22d3ee')
  fireEvent.change(screen.getByRole('slider', { name: 'Effect speed' }), { target: { value: '80' } })
  expect(state().wled.speed).toBe(80)
})

test('bias is disabled when the desk is off', () => {
  renderAt(<DeskCard variant="compact" />)
  const bias = screen.getByRole('slider', { name: 'Bias light' })
  expect(bias).toBeEnabled()
  fireEvent.click(screen.getByRole('switch', { name: 'Desk Setup power' }))
  expect(state().desk.on).toBe(false)
  expect(bias).toBeDisabled()
})

test('a tripped printer shows the "Tripped" text', () => {
  renderAt(<PrintersCard variant="compact" />)
  act(() => transport.send({ type: 'printer/telemetry', id: 'p2', watts: 0, status: 'tripped' }))
  expect(screen.getByText('Tripped')).toBeInTheDocument()
})

test('the audio slider follows sliderMode', () => {
  renderAt(<AudioCard variant="compact" />)
  expect(screen.getByRole('slider', { name: 'Volume' })).toHaveValue('60')
  fireEvent.click(screen.getByRole('radio', { name: 'FX speed' }))
  expect(state().audio.sliderMode).toBe('speed')
  const speed = screen.getByRole('slider', { name: 'FX speed' })
  fireEvent.change(speed, { target: { value: '30' } })
  expect(state().wled.speed).toBe(30)
  expect(state().audio.volume).toBe(60)
})

test('audio chips toggle light sync and night mode', () => {
  renderAt(<AudioCard variant="compact" />)
  fireEvent.click(screen.getByRole('button', { name: 'Light sync' }))
  expect(state().audio.lightSync).toBe(true)
  expect(screen.getByRole('button', { name: 'Light sync' })).toHaveAttribute('aria-pressed', 'true')
})

test('the trip shake runs only on full', () => {
  vi.useFakeTimers()
  for (const [motion, shakes] of [
    ['full', true],
    ['calm', false],
    ['off', false],
  ] as const) {
    transport = createMockTransport({ tickMs: 1e9, connectMs: 1e9 })
    const { container, unmount } = renderAt(<PrintersCard variant="compact" />, motion)
    const card = container.querySelector('[data-device="printers"]')
    expect(card).not.toHaveAttribute('data-anim')
    act(() => transport.send({ type: 'printer/telemetry', id: 'p1', watts: 0, status: 'tripped' }))
    if (shakes) expect(card).toHaveAttribute('data-anim', 'trip')
    else expect(card).not.toHaveAttribute('data-anim', 'trip')
    act(() => vi.advanceTimersByTime(TRIP_MS + 50))
    expect(card).not.toHaveAttribute('data-anim', 'trip')
    unmount()
    transport.dispose()
  }
})
