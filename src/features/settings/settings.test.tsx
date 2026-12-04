import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createMockTransport } from '../../room/mockTransport'
import { RoomProvider } from '../../room/RoomProvider'
import type { RoomTransport } from '../../room/transport'
import { DEFAULT_APPEARANCE, STORAGE_KEY, type Appearance } from '../../theme/storage'
import { ThemeProvider } from '../../theme/ThemeContext'
import { SettingsView } from './SettingsView'

let transport: RoomTransport
const realMatchMedia = window.matchMedia

function renderSettings(stored: Partial<Appearance> = {}) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...DEFAULT_APPEARANCE, ...stored }))
  return render(
    <RoomProvider transport={transport}>
      {/* Same wiring as main.tsx: with "link strip" on, the strip follows the mood colour. */}
      <ThemeProvider onMoodApplied={(m) => transport.send({ type: 'wled/setColor', color: m.primary })}>
        <SettingsView />
      </ThemeProvider>
    </RoomProvider>,
  )
}

const stored = (): Appearance => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
const html = document.documentElement

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = (query: string) =>
    ({
      ...realMatchMedia(query),
      matches: reduce && query === '(prefers-reduced-motion: reduce)',
    }) as MediaQueryList
}

beforeEach(() => {
  localStorage.clear()
  transport = createMockTransport({ tickMs: 1e9, connectMs: 1e9 })
})
afterEach(() => {
  window.matchMedia = realMatchMedia
  transport.dispose()
  html.removeAttribute('data-scheme')
  html.removeAttribute('style')
})

test('the Light mode toggle sets data-scheme=light and persists', async () => {
  renderSettings()
  expect(html.dataset.scheme).toBe('dark')
  fireEvent.click(screen.getByRole('switch', { name: 'Light mode' }))
  await waitFor(() => expect(html.dataset.scheme).toBe('light'))
  expect(stored().scheme).toBe('light')
})

test('toggling Light mode twice quickly ends on the last intent', async () => {
  renderSettings()
  const toggle = screen.getByRole('switch', { name: 'Light mode' })
  fireEvent.click(toggle)
  fireEvent.click(toggle)
  await waitFor(() => expect(stored().scheme).toBe('dark'))
  expect(html.dataset.scheme).toBe('dark')
  expect(toggle).toHaveAttribute('aria-checked', 'false')
})

test('the Motion segment persists', () => {
  renderSettings()
  const motion = screen.getByRole('radiogroup', { name: 'Motion' })
  fireEvent.click(within(motion).getByRole('radio', { name: 'Calm' }))
  expect(stored().motion).toBe('calm')
  expect(screen.queryByText(/Your system asks for reduced motion/)).toBeNull()
})

test('the reduced-motion helper appears only when the OS asks for it', () => {
  mockReducedMotion(true)
  renderSettings()
  expect(screen.getByText('Your system asks for reduced motion, so Full acts as Calm.')).toBeInTheDocument()
})

test('Cyber Cyan applies and persists', async () => {
  renderSettings()
  const moods = screen.getByRole('radiogroup', { name: 'Mood' })
  fireEvent.click(within(moods).getByRole('radio', { name: 'Cyber Cyan' }))
  await waitFor(() => expect(stored().mood.id).toBe('cyber-cyan'))
  expect(within(moods).getByRole('radio', { name: 'Cyber Cyan' })).toHaveAttribute('aria-checked', 'true')
  expect(html.style.getPropertyValue('--accent-primary')).not.toBe('')
})

test('an invalid hex shows the error and keeps the last good colour', async () => {
  renderSettings()
  const field = screen.getByRole('textbox', { name: 'Hex colour' })
  fireEvent.change(field, { target: { value: '#zz12' } })
  fireEvent.blur(field)
  expect(screen.getByText('Use a hex colour like #8C6BF9')).toBeInTheDocument()
  expect(field).toHaveAttribute('aria-invalid', 'true')
  await act(() => new Promise((r) => setTimeout(r, 300)))
  expect(localStorage.getItem(STORAGE_KEY) && stored().mood.primary).toBe('#8c6bf9')

  fireEvent.change(field, { target: { value: '#22d3ee' } })
  fireEvent.blur(field)
  expect(screen.queryByText('Use a hex colour like #8C6BF9')).toBeNull()
  await waitFor(() => expect(stored().mood.primary).toBe('#22d3ee'))
})

test('a hue change yields a custom mood after the debounce', async () => {
  vi.useFakeTimers()
  try {
    renderSettings()
    fireEvent.change(screen.getByRole('slider', { name: 'Hue' }), { target: { value: '120' } })
    expect(localStorage.getItem(STORAGE_KEY) && stored().mood.id).toBe('obsidian-violet')
    act(() => vi.advanceTimersByTime(260))
    expect(stored().mood.id).toBe('custom')
  } finally {
    vi.useRealTimers()
  }
})

test('with Match WLED strip on, picking a preset sends its colour to the strip', async () => {
  renderSettings()
  fireEvent.click(screen.getByRole('switch', { name: 'Match WLED strip to mood' }))
  const moods = screen.getByRole('radiogroup', { name: 'Mood' })
  fireEvent.click(within(moods).getByRole('radio', { name: 'Emerald Focus' }))
  await waitFor(() => expect(transport.getSnapshot().wled.color).toBe('#10b981'))
  expect(stored().linkStrip).toBe(true)
})

test('reset returns to Obsidian Violet', async () => {
  renderSettings({ mood: { id: 'custom', name: 'Custom', primary: '#22aa44', glow: 0.5 } })
  fireEvent.click(screen.getByRole('button', { name: 'Reset to Obsidian Violet' }))
  await waitFor(() => expect(stored().mood.id).toBe('obsidian-violet'))
})

test('About shows the phase and connection status', () => {
  renderSettings()
  expect(screen.getByText('Phase 1 · simulated devices')).toBeInTheDocument()
  expect(screen.getByText('Connecting')).toBeInTheDocument()
})
