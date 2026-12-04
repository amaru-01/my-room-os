import { describe, expect, test } from 'vitest'
import { DEFAULT_MOOD } from './moods'
import {
  applyAppearance,
  loadAppearance,
  resolveScheme,
  saveAppearance,
  STORAGE_KEY,
  type Appearance,
} from './storage'

function fakeStorage(raw: string | null): Storage {
  const data = new Map<string, string>()
  if (raw !== null) data.set(STORAGE_KEY, raw)
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  }
}

const DEFAULTS: Appearance = { v: 1, mood: DEFAULT_MOOD, linkStrip: false, scheme: null, motion: 'full' }

describe('loadAppearance', () => {
  test.each([null, '{bad', '{"v":0}', '{"v":1,"mood":{"primary":"red"}}', '{"v":1,"scheme":"blue"}', '[]', '42', 'null'])(
    'falls back to defaults for %s',
    (raw) => {
      expect(loadAppearance(fakeStorage(raw))).toEqual(DEFAULTS)
    },
  )

  test('never throws when storage itself throws', () => {
    const throwing = { getItem: () => { throw new Error('SecurityError') } } as unknown as Storage
    expect(loadAppearance(throwing)).toEqual(DEFAULTS)
  })

  test('partial valid data keeps valid fields', () => {
    const raw = JSON.stringify({ v: 1, scheme: 'light', mood: { primary: 'nope' }, motion: 'calm', linkStrip: 'yes' })
    expect(loadAppearance(fakeStorage(raw))).toEqual({ ...DEFAULTS, scheme: 'light', motion: 'calm' })
  })

  test('valid custom mood survives, hex normalised', () => {
    const mood = { id: 'custom', name: 'Custom', primary: '#FF0000', secondary: '#0f0', glow: 0.5 }
    expect(loadAppearance(fakeStorage(JSON.stringify({ v: 1, mood }))).mood).toEqual({
      ...mood,
      primary: '#ff0000',
      secondary: '#00ff00',
    })
  })

  test('invalid secondary is dropped, mood kept', () => {
    const mood = { id: 'c', name: 'C', primary: '#ff0000', secondary: 'blue', glow: 0.5 }
    expect(loadAppearance(fakeStorage(JSON.stringify({ v: 1, mood }))).mood).toEqual({
      id: 'c', name: 'C', primary: '#ff0000', glow: 0.5,
    })
  })

  test('glow clamped to 0.2–0.8', () => {
    const load = (glow: number) =>
      loadAppearance(fakeStorage(JSON.stringify({ v: 1, mood: { id: 'c', name: 'c', primary: '#ff0000', glow } }))).mood.glow
    expect(load(5)).toBe(0.8)
    expect(load(-1)).toBe(0.2)
    expect(load(0.45)).toBe(0.45)
  })

  test('round-trips through saveAppearance', () => {
    const s = fakeStorage(null)
    const a: Appearance = { ...DEFAULTS, scheme: 'dark', motion: 'off', linkStrip: true }
    saveAppearance(a, s)
    expect(loadAppearance(s)).toEqual(a)
  })

  test('saveAppearance never throws (quota / private mode)', () => {
    const full = { setItem: () => { throw new Error('QuotaExceededError') } } as unknown as Storage
    expect(() => saveAppearance(DEFAULTS, full)).not.toThrow()
  })
})

test('resolveScheme: stored wins, else OS', () => {
  expect(resolveScheme(null, { matches: true })).toBe('light')
  expect(resolveScheme(null, { matches: false })).toBe('dark')
  expect(resolveScheme('dark', { matches: true })).toBe('dark')
  expect(resolveScheme('light', { matches: false })).toBe('light')
})

test('applyAppearance writes data-scheme, color-scheme and accent vars', () => {
  const el = document.createElement('html')
  applyAppearance(el, DEFAULTS, 'light')
  expect(el.dataset.scheme).toBe('light')
  expect(el.style.colorScheme).toBe('light')
  expect(el.style.getPropertyValue('--accent-primary')).toBe('#8c6bf9')
  expect(el.style.getPropertyValue('--accent-glow')).toContain('33%')
})
