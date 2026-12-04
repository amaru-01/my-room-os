import { expect, test } from 'vitest'
import { ambientParams, breathePeriodMs, renderEffect, type EffectParams } from './effects'

const P = { effect: 'solid', color: '#8c6bf9', brightness: 100, speed: 50, on: true, t: 0, n: 10 } as const

function frame(p: Partial<EffectParams & { t: number; n: number }>): Uint8ClampedArray {
  const n = p.n ?? P.n
  const out = new Uint8ClampedArray(n * 3)
  renderEffect(out, { ...P, ...p, n })
  return out
}

/** Sum of the three channels of LED i. */
const lum = (o: Uint8ClampedArray, i: number) => o[i * 3] + o[i * 3 + 1] + o[i * 3 + 2]

test('off → all zeros', () => {
  const o = new Uint8ClampedArray(30).fill(9)
  renderEffect(o, { ...P, on: false })
  expect(o.every((v) => v === 0)).toBe(true)
})

test('solid = colour × brightness on every LED', () => {
  const full = frame({})
  for (let i = 0; i < P.n; i++) expect([full[i * 3], full[i * 3 + 1], full[i * 3 + 2]]).toEqual([0x8c, 0x6b, 0xf9])
  const half = frame({ brightness: 50 })
  for (let i = 0; i < P.n; i++) {
    expect(Math.abs(half[i * 3] - 0x8c / 2)).toBeLessThanOrEqual(1)
    expect(Math.abs(half[i * 3 + 2] - 0xf9 / 2)).toBeLessThanOrEqual(1)
  }
})

test('breathe is periodic and speed shortens the period', () => {
  const T = breathePeriodMs(50)
  const a = frame({ effect: 'breathe', t: 1234 })
  const b = frame({ effect: 'breathe', t: 1234 + T })
  expect([...a]).toEqual([...b])
  // DESIGN C4: T spans 2–8s, faster speed → shorter period.
  expect(breathePeriodMs(0)).toBe(8000)
  expect(breathePeriodMs(100)).toBe(2000)
  expect(breathePeriodMs(80)).toBeLessThan(breathePeriodMs(20))
  // Floor of 0.35: never fully dark while on.
  const trough = frame({ effect: 'breathe', t: 0 })
  expect(trough[2]).toBeGreaterThanOrEqual(Math.floor(0xf9 * 0.35))
})

test('chase head moves forward over time', () => {
  const n = 60
  const head = (t: number) => {
    const o = frame({ effect: 'chase', n, t })
    let best = 0
    for (let i = 1; i < n; i++) if (lum(o, i) > lum(o, best)) best = i
    return best
  }
  const h0 = head(0)
  const h1 = head(200)
  expect((h1 - h0 + n) % n).toBeGreaterThan(0)
  expect((h1 - h0 + n) % n).toBeLessThan(n / 2)
})

test('aurora is deterministic for the same t', () => {
  const a = frame({ effect: 'aurora', n: 60, t: 4321 })
  const b = frame({ effect: 'aurora', n: 60, t: 4321 })
  expect([...a]).toEqual([...b])
  const c = frame({ effect: 'aurora', n: 60, t: 6000 })
  expect([...a]).not.toEqual([...c])
})

test('ambientParams intensity tracks brightness and drains to 0 when off', () => {
  const base = { effect: 'solid', color: '#8c6bf9', brightness: 80, speed: 50, on: true } as const
  expect(ambientParams(base, 0)).toMatchObject({ r: 0x8c, g: 0x6b, b: 0xf9, intensity: 0.8, hueShift: 0 })
  expect(ambientParams({ ...base, brightness: 40 }, 0).intensity).toBeCloseTo(0.4)
  expect(ambientParams({ ...base, on: false }, 0).intensity).toBe(0)
  // Aurora hue drifts within ±25°; chase orbits the rim.
  const hs = Array.from({ length: 40 }, (_, i) => ambientParams({ ...base, effect: 'aurora' }, i * 250).hueShift)
  expect(Math.max(...hs.map(Math.abs))).toBeLessThanOrEqual(25)
  expect(Math.max(...hs)).toBeGreaterThan(10)
  const r0 = ambientParams({ ...base, effect: 'chase' }, 0).rimAngle
  const r1 = ambientParams({ ...base, effect: 'chase' }, 500).rimAngle
  expect(r1).not.toBe(r0)
})
