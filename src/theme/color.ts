/* Colour maths for the mood engine (DESIGN §2.1).
   sRGB ⇄ HSL, sRGB ⇄ OKLab/OKLCH (Björn Ottosson), WCAG 2 contrast, and
   deriveTokens(): one mood + scheme → the 10 runtime accent variables.
   No colour library: everything here is small, pure and tested. */
import type { Mood } from './moods'

export type Hex = `#${string}`
export type Scheme = 'dark' | 'light'

export interface Hsl {
  /** 0–360 */
  h: number
  /** 0–100 */
  s: number
  /** 0–100 */
  l: number
}

interface Oklch {
  L: number
  C: number
  /** degrees; NaN when achromatic */
  h: number
}

type Rgb = [number, number, number] // 0–1, gamma-encoded sRGB

export type AccentVar =
  | '--accent-primary'
  | '--accent-light'
  | '--accent-hot'
  | '--accent-secondary'
  | '--accent-glow'
  | '--accent-tint'
  | '--accent-pill'
  | '--accent-text'
  | '--accent-on'
  | '--accent-soft'

export type AccentTokens = Record<AccentVar, string>

/** Card face centre per scheme (DESIGN §1.1 --surface). */
export const SURFACE: Record<Scheme, Hex> = { dark: '#1d212c', light: '#e6eaf1' }
/** Recessed tracks per scheme (DESIGN §1.1 --inset). */
export const INSET: Record<Scheme, Hex> = { dark: '#13161f', light: '#d6dbe5' }

const ON_DARK: Hex = '#0b0b10'
const ON_LIGHT: Hex = '#ffffff'
const LIGHT_GLOW_FACTOR = 0.55
const MIN_CONTRAST = 4.5

// ───────────────────────── parsing / hex ─────────────────────────

/** Accepts `#rgb` or `#rrggbb` (any case). Returns lower-case `#rrggbb`, or null. */
export function parseHex(s: string): Hex | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s.trim())
  if (!m) return null
  let body = m[1].toLowerCase()
  if (body.length === 3) body = [...body].map((c) => c + c).join('')
  return `#${body}`
}

function hexToRgb(h: Hex): Rgb {
  const n = parseInt(h.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function rgbToHex([r, g, b]: Rgb): Hex {
  const to = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${to(r)}${to(g)}${to(b)}`
}

// ───────────────────────── HSL ─────────────────────────

export function hexToHsl(h: Hex): Hsl {
  const [r, g, b] = hexToRgb(h)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  let hue = 0
  let s = 0
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === r) hue = ((g - b) / d) % 6
    else if (max === g) hue = (b - r) / d + 2
    else hue = (r - g) / d + 4
    hue *= 60
    if (hue < 0) hue += 360
  }
  return { h: hue, s: s * 100, l: l * 100 }
}

export function hslToHex({ h, s, l }: Hsl): Hex {
  const sat = Math.min(100, Math.max(0, s)) / 100
  const lig = Math.min(100, Math.max(0, l)) / 100
  const hue = ((h % 360) + 360) % 360
  const k = (n: number) => (n + hue / 30) % 12
  const a = sat * Math.min(lig, 1 - lig)
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return rgbToHex([f(0), f(8), f(4)])
}

// ───────────────────────── OKLab / OKLCH ─────────────────────────

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

function rgbToOklab([R, G, B]: Rgb): [number, number, number] {
  const r = toLinear(R)
  const g = toLinear(G)
  const b = toLinear(B)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

/** Linear-light sRGB (may be out of [0,1]). */
function oklabToLinear(L: number, a: number, b: number): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

function hexToOklch(h: Hex): Oklch {
  const [L, a, b] = rgbToOklab(hexToRgb(h))
  const C = Math.hypot(a, b)
  const hue = C < 1e-4 ? NaN : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
  return { L, C, h: hue }
}

const EPS = 1e-6
const inGamut = (rgb: Rgb) => rgb.every((v) => v >= -EPS && v <= 1 + EPS)

/** OKLCH → hex; out-of-gamut colours keep L and hue and lose chroma (CSS Color 4 style). */
function oklchToHex({ L, C, h }: Oklch): Hex {
  const lum = Math.min(1, Math.max(0, L))
  const rad = ((Number.isNaN(h) ? 0 : h) * Math.PI) / 180
  const lin = (c: number) => oklabToLinear(lum, c * Math.cos(rad), c * Math.sin(rad))
  let rgb = lin(C)
  if (!inGamut(rgb)) {
    let lo = 0
    let hi = C
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2
      if (inGamut(lin(mid))) lo = mid
      else hi = mid
    }
    rgb = lin(lo)
  }
  return rgbToHex(rgb.map(toGamma) as Rgb)
}

/** Interpolates a → b by t (0 = a, 1 = b) in OKLCH.
    `shorter` (default) matches `color-mix(in oklch, a (1-t), b t)`.
    `keep-a` holds a's hue and mixes only L and C: an accent lighting a
    neutral surface keeps its hue, as sampled in the reference (DESIGN §2.1). */
export function mixOklch(a: Hex, b: Hex, t: number, hue: 'shorter' | 'keep-a' = 'shorter'): Hex {
  if (t <= 0) return a
  if (t >= 1) return b
  const A = hexToOklch(a)
  const B = hexToOklch(b)
  let h: number
  if (hue === 'keep-a') h = A.h
  else if (Number.isNaN(A.h) && Number.isNaN(B.h)) h = NaN
  else if (Number.isNaN(A.h)) h = B.h
  else if (Number.isNaN(B.h)) h = A.h
  else {
    let d = B.h - A.h
    if (d > 180) d -= 360
    else if (d < -180) d += 360
    h = (A.h + d * t + 360) % 360
  }
  return oklchToHex({ L: A.L + (B.L - A.L) * t, C: A.C + (B.C - A.C) * t, h })
}

// ───────────────────────── contrast ─────────────────────────

function luminance(h: Hex): number {
  const [r, g, b] = hexToRgb(h).map(toLinear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2 contrast ratio, 1–21. */
export function contrastRatio(a: Hex, b: Hex): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** Euclidean distance in OKLab (0 = identical; ~0.02 is a just-noticeable difference). */
export function deltaEOk(a: Hex, b: Hex): number {
  const A = rgbToOklab(hexToRgb(a))
  const B = rgbToOklab(hexToRgb(b))
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2])
}

/** Moves fg's OKLCH lightness in `direction` until it reaches `min` contrast on bg (falls back to white/black). */
export function ensureContrast(fg: Hex, bg: Hex, min: number, direction: 'lighter' | 'darker'): Hex {
  if (contrastRatio(fg, bg) >= min) return fg
  const c = hexToOklch(fg)
  const step = direction === 'lighter' ? 0.01 : -0.01
  for (let L = c.L + step; L >= 0 && L <= 1; L += step) {
    const candidate = oklchToHex({ ...c, L })
    if (contrastRatio(candidate, bg) >= min) return candidate
  }
  return direction === 'lighter' ? '#ffffff' : '#000000'
}

// ───────────────────────── tokens ─────────────────────────

const pct = (x: number) => Math.round(x * 100)

/** Picks the readable label colour for a pill, nudging the pill 0.03 L at a time if neither reaches 4.5:1. */
function resolvePill(pill: Hex): { pill: Hex; on: Hex } {
  const best = (p: Hex) => (contrastRatio(ON_DARK, p) >= contrastRatio(ON_LIGHT, p) ? ON_DARK : ON_LIGHT)
  let on = best(pill)
  const c = hexToOklch(pill)
  // Move the pill away from its label: darker under white text, lighter under dark text.
  const step = on === ON_LIGHT ? -0.03 : 0.03
  let L = c.L
  while (contrastRatio(on, pill) < MIN_CONTRAST && L > 0 && L < 1) {
    L += step
    pill = oklchToHex({ ...c, L })
    on = best(pill)
  }
  return { pill, on }
}

/** One mood + scheme → the 10 runtime accent variables of DESIGN §2.1. */
export function deriveTokens(m: Mood, scheme: Scheme): AccentTokens {
  const primary = parseHex(m.primary) ?? '#8c6bf9'
  const secondaryInput = m.secondary ? parseHex(m.secondary) : null
  const secondary =
    secondaryInput ?? (() => {
      const hsl = hexToHsl(primary)
      return hslToHex({ ...hsl, h: hsl.h - 55 })
    })()
  const glow = Math.min(0.8, Math.max(0.2, m.glow)) * (scheme === 'light' ? LIGHT_GLOW_FACTOR : 1)
  const { pill, on } = resolvePill(mixOklch(primary, INSET[scheme], 0.22, 'keep-a'))

  return {
    '--accent-primary': primary,
    '--accent-light': mixOklch(primary, '#ffffff', 0.52, 'keep-a'),
    '--accent-hot': mixOklch(primary, '#ffffff', 0.88),
    '--accent-secondary': secondary,
    '--accent-glow': `color-mix(in oklch, ${primary} ${pct(glow)}%, transparent)`,
    '--accent-tint': mixOklch(primary, INSET[scheme], 0.78, 'keep-a'),
    '--accent-pill': pill,
    '--accent-text': ensureContrast(primary, SURFACE[scheme], MIN_CONTRAST, scheme === 'dark' ? 'lighter' : 'darker'),
    '--accent-on': on,
    '--accent-soft': `color-mix(in oklch, ${primary} 14%, transparent)`,
  }
}
