/* LED effect maths (DESIGN §4.9, §6.3 C4/C5). Pure functions of t, so Phase 2 can swap in real `lv` frames
   while the ambient spill keeps using ambientParams(). */
import type { Hex } from '../theme/color'
import type { Pct, WledEffect } from '../room/types'

export interface EffectParams {
  effect: WledEffect
  color: Hex
  brightness: Pct
  speed: Pct
  on: boolean
}

export interface AmbientParams {
  /** Base strip colour, 0–255. */
  r: number
  g: number
  b: number
  /** 0–1: brightness × effect modulation; 0 when off. */
  intensity: number
  /** Degrees, ±25 (aurora only). */
  hueShift: number
  /** Degrees for `--rim-angle` (chase orbits; otherwise the resting 135°). */
  rimAngle: number
}

const REST_RIM_ANGLE = 135
const AURORA_HUE_DEG = 25
const AURORA_HUE_PERIOD_MS = 9000
const BREATHE_FLOOR = 0.35
const CHASE_TAIL = 8
const CHASE_FLOOR = 0.06

/** DESIGN C4: breathe period T spans 8s (speed 0) to 2s (speed 100). */
export function breathePeriodMs(speed: Pct): number {
  return 8000 - (clampPct(speed) / 100) * 6000
}

/** 0.35 + 0.65·sin²(πt/T). */
function breatheLevel(t: number, speed: Pct): number {
  const s = Math.sin((Math.PI * t) / breathePeriodMs(speed))
  return BREATHE_FLOOR + (1 - BREATHE_FLOOR) * s * s
}

/** Chase head speed: 4 LEDs/s at speed 0 up to 40 LEDs/s at speed 100. */
function chaseRate(speed: Pct): number {
  return 4 + clampPct(speed) * 0.36
}

/** Aurora time scale: 0.4× to 2×. */
function auroraScale(speed: Pct): number {
  return 0.4 + (clampPct(speed) / 100) * 1.6
}

function clampPct(v: number): number {
  return Math.min(100, Math.max(0, v))
}

export function hexToRgb255(h: Hex): [number, number, number] {
  const n = parseInt(h.slice(1, 7), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Rotates an RGB (0–255) colour's hue by `deg`, keeping saturation and lightness. Writes into `out`. */
export function rotateHue(r: number, g: number, b: number, deg: number, out: number[] = [0, 0, 0]): number[] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) {
    out[0] = r
    out[1] = g
    out[2] = b
    return out
  }
  const s = d / (1 - Math.abs(2 * l - 1))
  let h = max === rn ? ((gn - bn) / d) % 6 : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4
  h = (((h * 60 + deg) % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  const [r1, g1, b1] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x]
  out[0] = (r1 + m) * 255
  out[1] = (g1 + m) * 255
  out[2] = (b1 + m) * 255
  return out
}

/** Writes RGB triplets for `n` LEDs into `out` (length ≥ 3n). */
export function renderEffect(out: Uint8ClampedArray, p: EffectParams & { t: number; n: number }): void {
  const { n, t } = p
  if (!p.on || p.brightness <= 0) {
    out.fill(0, 0, n * 3)
    return
  }
  const k = clampPct(p.brightness) / 100
  const [r, g, b] = hexToRgb255(p.color)

  switch (p.effect) {
    case 'solid':
    case 'breathe': {
      const lv = p.effect === 'breathe' ? k * breatheLevel(t, p.speed) : k
      for (let i = 0; i < n; i++) {
        out[i * 3] = r * lv
        out[i * 3 + 1] = g * lv
        out[i * 3 + 2] = b * lv
      }
      return
    }
    case 'chase': {
      const head = ((t / 1000) * chaseRate(p.speed)) % n
      for (let i = 0; i < n; i++) {
        const behind = (head - i + n) % n // 0 at the head, growing along the tail
        const tail = behind < CHASE_TAIL ? (1 - behind / CHASE_TAIL) ** 2 : 0
        const lv = k * Math.max(CHASE_FLOOR, tail)
        out[i * 3] = r * lv
        out[i * 3 + 1] = g * lv
        out[i * 3 + 2] = b * lv
      }
      return
    }
    case 'aurora': {
      const ts = (t / 1000) * auroraScale(p.speed)
      const rgb = [0, 0, 0]
      for (let i = 0; i < n; i++) {
        const x = n > 1 ? i / (n - 1) : 0
        const w1 = 0.5 + 0.5 * Math.sin(2 * Math.PI * (x * 1.4 + ts * 0.21))
        const w2 = 0.5 + 0.5 * Math.sin(2 * Math.PI * (x * 0.6 - ts * 0.13) + 1.3)
        const lv = k * (0.3 + 0.7 * (0.6 * w1 + 0.4 * w2))
        const hue = AURORA_HUE_DEG * Math.sin(2 * Math.PI * (x * 0.8 + (ts * 1000) / AURORA_HUE_PERIOD_MS))
        rotateHue(r, g, b, hue, rgb)
        out[i * 3] = rgb[0] * lv
        out[i * 3 + 1] = rgb[1] * lv
        out[i * 3 + 2] = rgb[2] * lv
      }
      return
    }
  }
}

/** The room-light field behind the hero card (C4). */
export function ambientParams(p: EffectParams, t: number): AmbientParams {
  const [r, g, b] = hexToRgb255(p.color)
  const k = p.on ? clampPct(p.brightness) / 100 : 0
  const intensity = p.effect === 'breathe' ? k * breatheLevel(t, p.speed) : k
  const hueShift = p.effect === 'aurora' ? AURORA_HUE_DEG * Math.sin((2 * Math.PI * t) / AURORA_HUE_PERIOD_MS) : 0
  // Chase: 45°/s at speed 0 up to 315°/s at speed 100.
  const rimAngle =
    p.effect === 'chase' ? (REST_RIM_ANGLE + (t / 1000) * (45 + clampPct(p.speed) * 2.7)) % 360 : REST_RIM_ANGLE
  return { r, g, b, intensity, hueShift, rimAngle }
}
