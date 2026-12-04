import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { PRESETS } from './moods'
import { STORAGE_KEY } from './storage'
import { ThemeProvider, useTheme } from './ThemeContext'

type Listener = (e: { matches: boolean }) => void
let osLight = false
const listeners = new Set<Listener>()
const realMatchMedia = window.matchMedia

beforeEach(() => {
  localStorage.clear()
  osLight = false
  listeners.clear()
  window.matchMedia = ((query: string) => ({
    get matches() {
      return query.includes('light') ? osLight : false
    },
    media: query,
    onchange: null,
    addEventListener: (_: string, l: Listener) => listeners.add(l),
    removeEventListener: (_: string, l: Listener) => listeners.delete(l),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  })) as unknown as typeof window.matchMedia
})

afterEach(() => {
  window.matchMedia = realMatchMedia
  document.documentElement.removeAttribute('data-scheme')
  document.documentElement.removeAttribute('style')
})

function setOs(light: boolean) {
  osLight = light
  act(() => listeners.forEach((l) => l({ matches: light })))
}

function Probe() {
  const t = useTheme()
  return (
    <div>
      <span data-testid="scheme">{t.scheme}</span>
      <span data-testid="pref">{String(t.schemePref)}</span>
      <button onClick={() => t.setScheme('light')}>light</button>
      <button onClick={() => t.setScheme('dark')}>dark</button>
      <button onClick={() => t.setMood(PRESETS[1])}>cyan</button>
      <button onClick={() => t.setLinkStrip(true)}>link</button>
      <button onClick={() => t.setMotionPref('calm')}>calm</button>
    </div>
  )
}

test('setScheme writes data-scheme and persists', async () => {
  render(<ThemeProvider><Probe /></ThemeProvider>)
  expect(document.documentElement.dataset.scheme).toBe('dark')
  await userEvent.click(screen.getByText('light'))
  expect(document.documentElement.dataset.scheme).toBe('light')
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).scheme).toBe('light')
})

test('OS scheme change is followed only while schemePref is null', async () => {
  render(<ThemeProvider><Probe /></ThemeProvider>)
  expect(screen.getByTestId('pref')).toHaveTextContent('null')
  setOs(true)
  expect(screen.getByTestId('scheme')).toHaveTextContent('light')
  expect(document.documentElement.dataset.scheme).toBe('light')

  await userEvent.click(screen.getByText('dark'))
  setOs(true)
  setOs(false)
  setOs(true)
  expect(screen.getByTestId('scheme')).toHaveTextContent('dark')
})

test('setMood applies accent vars and persists', async () => {
  render(<ThemeProvider><Probe /></ThemeProvider>)
  await userEvent.click(screen.getByText('cyan'))
  expect(document.documentElement.style.getPropertyValue('--accent-primary')).toBe('#22d3ee')
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).mood.id).toBe('cyber-cyan')
})

test('setMotionPref persists', async () => {
  render(<ThemeProvider><Probe /></ThemeProvider>)
  await userEvent.click(screen.getByText('calm'))
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).motion).toBe('calm')
})

test('onMoodApplied fires only while linkStrip is on', async () => {
  const onMoodApplied = vi.fn()
  render(<ThemeProvider onMoodApplied={onMoodApplied}><Probe /></ThemeProvider>)
  await userEvent.click(screen.getByText('cyan'))
  expect(onMoodApplied).not.toHaveBeenCalled()
  await userEvent.click(screen.getByText('link'))
  expect(onMoodApplied).toHaveBeenLastCalledWith(PRESETS[1])
})

test('useTheme outside provider throws a clear error', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect(() => render(<Probe />)).toThrow(/ThemeProvider/)
})
