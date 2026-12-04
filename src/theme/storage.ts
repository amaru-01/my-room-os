/* Appearance persistence and DOM application (DESIGN §2.4, §2.5).
   Imported by both ThemeContext and the inline pre-paint script, so this module
   must stay React-free and side-effect-free. */
import { deriveTokens, parseHex, type Hex, type Scheme } from './color'
import { DEFAULT_MOOD, type Mood } from './moods'

export type MotionPref = 'full' | 'calm' | 'off'

export interface Appearance {
  v: 1
  mood: Mood
  linkStrip: boolean
  /** null = follow the OS `prefers-color-scheme`. */
  scheme: Scheme | null
  motion: MotionPref
}

export const STORAGE_KEY = 'amaru-room-os:appearance:v1'

export const DEFAULT_APPEARANCE: Appearance = {
  v: 1,
  mood: DEFAULT_MOOD,
  linkStrip: false,
  scheme: null,
  motion: 'full',
}

const GLOW_MIN = 0.2
const GLOW_MAX = 0.8
const MOTION_PREFS: readonly MotionPref[] = ['full', 'calm', 'off']

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x)

/** Returns a normalised mood, or null when any required field is invalid. An invalid secondary is dropped. */
function parseMood(x: unknown): Mood | null {
  if (!isRecord(x)) return null
  const { id, name, primary, secondary, glow } = x
  if (typeof id !== 'string' || id === '' || typeof name !== 'string') return null
  const p = typeof primary === 'string' ? parseHex(primary) : null
  if (!p || typeof glow !== 'number' || !Number.isFinite(glow)) return null
  const mood: Mood = { id, name, primary: p, glow: Math.min(GLOW_MAX, Math.max(GLOW_MIN, glow)) }
  const s: Hex | null = typeof secondary === 'string' ? parseHex(secondary) : null
  if (s) mood.secondary = s
  return mood
}

function browserStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined // access can throw (sandboxed iframe, blocked cookies)
  }
}

/** Reads the stored appearance. Never throws: each invalid field falls back to its default. */
export function loadAppearance(storage: Storage | undefined = browserStorage()): Appearance {
  let raw: unknown
  try {
    const text = storage?.getItem(STORAGE_KEY)
    if (!text) return DEFAULT_APPEARANCE
    raw = JSON.parse(text)
  } catch {
    return DEFAULT_APPEARANCE
  }
  if (!isRecord(raw) || raw.v !== 1) return DEFAULT_APPEARANCE

  return {
    v: 1,
    mood: parseMood(raw.mood) ?? DEFAULT_MOOD,
    linkStrip: typeof raw.linkStrip === 'boolean' ? raw.linkStrip : DEFAULT_APPEARANCE.linkStrip,
    scheme: raw.scheme === 'dark' || raw.scheme === 'light' ? raw.scheme : null,
    motion: MOTION_PREFS.includes(raw.motion as MotionPref) ? (raw.motion as MotionPref) : DEFAULT_APPEARANCE.motion,
  }
}

/** Persists the appearance. Never throws (quota, private mode). */
export function saveAppearance(a: Appearance, storage: Storage | undefined = browserStorage()): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(a))
  } catch {
    /* the UI keeps working with in-memory state */
  }
}

/** The stored preference wins; otherwise follow the OS. `mql.matches` = OS prefers light. */
export function resolveScheme(pref: Scheme | null, mql: { matches: boolean }): Scheme {
  return pref ?? (mql.matches ? 'light' : 'dark')
}

/** Writes `data-scheme`, `color-scheme` and the 10 accent variables onto `el`. */
export function applyAppearance(el: HTMLElement, a: Appearance, scheme: Scheme): void {
  el.dataset.scheme = scheme
  el.style.colorScheme = scheme
  const tokens = deriveTokens(a.mood, scheme)
  for (const [name, value] of Object.entries(tokens)) el.style.setProperty(name, value)
}

export const PREFERS_LIGHT_QUERY = '(prefers-color-scheme: light)'
