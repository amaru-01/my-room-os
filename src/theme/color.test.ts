import { expect, test } from 'vitest'
import {
  contrastRatio,
  deltaEOk,
  deriveTokens,
  hexToHsl,
  hslToHex,
  mixOklch,
  parseHex,
  SURFACE,
  type Hex,
} from './color'
import { PRESETS } from './moods'

test('parseHex', () => {
  expect(parseHex('#ABC')).toBe('#aabbcc')
  expect(parseHex('#8B5CF6')).toBe('#8b5cf6')
  expect(parseHex('8b5cf6')).toBeNull()
  expect(parseHex('#12345g')).toBeNull()
})

test('black on white = 21', () => expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1))

test('hsl round-trip', () => {
  expect(hslToHex(hexToHsl('#8c6bf9'))).toBe('#8c6bf9')
  expect(hexToHsl('#8c6bf9').h).toBeCloseTo(254, 0)
})

test('mixOklch endpoints', () => {
  expect(mixOklch('#8c6bf9', '#ffffff', 0)).toBe('#8c6bf9')
  expect(mixOklch('#8c6bf9', '#ffffff', 1)).toBe('#ffffff')
})

test('reference violet derives reference tones', () => {
  const t = deriveTokens({ ...PRESETS[0], secondary: undefined }, 'dark')
  expect(contrastRatio(t['--accent-light'] as Hex, '#c9b4fe')).toBeLessThan(1.15) // ≈ ref knob
  expect(hexToHsl(t['--accent-secondary'] as Hex).h).toBeCloseTo(199, -1) // when unset → −55°
})

test('preset secondary is used when set', () => {
  expect(deriveTokens(PRESETS[0], 'dark')['--accent-secondary']).toBe('#60c8fa')
})

test.each([
  ['#111111', 'dark'],
  ['#2a0a3a', 'dark'],
  ['#8c6bf9', 'dark'],
  ['#ffff00', 'light'],
  ['#e0f2fe', 'light'],
  ['#8c6bf9', 'light'],
] as const)('accent text/on readable: %s in %s', (primary, scheme) => {
  const t = deriveTokens({ id: 'c', name: 'c', primary, glow: 0.5 }, scheme)
  expect(contrastRatio(t['--accent-text'] as Hex, SURFACE[scheme])).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(t['--accent-on'] as Hex, t['--accent-pill'] as Hex)).toBeGreaterThanOrEqual(4.5)
})

test.each(PRESETS.flatMap((m) => [[m.id, 'dark'], [m.id, 'light']] as const))(
  'preset %s readable in %s',
  (id, scheme) => {
    const t = deriveTokens(PRESETS.find((m) => m.id === id)!, scheme)
    expect(contrastRatio(t['--accent-text'] as Hex, SURFACE[scheme])).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(t['--accent-on'] as Hex, t['--accent-pill'] as Hex)).toBeGreaterThanOrEqual(4.5)
  },
)

test('light scheme softens glow', () => {
  expect(deriveTokens({ id: 'c', name: 'c', primary: '#8c6bf9', glow: 0.6 }, 'light')['--accent-glow']).toBe(
    'color-mix(in oklch, #8c6bf9 33%, transparent)',
  )
})

test('derives all 10 accent variables as strings', () => {
  const t = deriveTokens(PRESETS[0], 'dark')
  expect(Object.keys(t).sort()).toEqual(
    [
      '--accent-glow', '--accent-hot', '--accent-light', '--accent-on', '--accent-pill',
      '--accent-primary', '--accent-secondary', '--accent-soft', '--accent-text', '--accent-tint',
    ],
  )
})

test('default mood matches sampled reference tones within ΔE(OKLab) 0.04', () => {
  const t = deriveTokens(PRESETS[0], 'dark')
  expect(deltaEOk(t['--accent-tint'] as Hex, '#211e46')).toBeLessThanOrEqual(0.04)
  expect(deltaEOk(t['--accent-pill'] as Hex, '#7960b9')).toBeLessThanOrEqual(0.04)
  expect(deltaEOk(t['--accent-light'] as Hex, '#c9b4fe')).toBeLessThanOrEqual(0.04)
  expect(deltaEOk(t['--accent-hot'] as Hex, '#f0ecfd')).toBeLessThanOrEqual(0.04)
})

test('deltaEOk is 0 for equal colours', () => expect(deltaEOk('#8c6bf9', '#8c6bf9')).toBe(0))
