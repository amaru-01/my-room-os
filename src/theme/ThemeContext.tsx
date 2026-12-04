/* ThemeProvider owns mood, scheme preference, motion preference and strip link.
   It writes the accent variables + data-scheme on <html> and persists every change. */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import type { Scheme } from './color'
import type { Mood } from './moods'
import {
  applyAppearance,
  loadAppearance,
  PREFERS_LIGHT_QUERY,
  resolveScheme,
  saveAppearance,
  type Appearance,
  type MotionPref,
} from './storage'

export interface ThemeValue {
  mood: Mood
  /** Effective scheme (stored preference, else OS). */
  scheme: Scheme
  /** null = following the OS. */
  schemePref: Scheme | null
  motionPref: MotionPref
  linkStrip: boolean
  setMood(m: Mood): void
  setScheme(s: Scheme): void
  setMotionPref(p: MotionPref): void
  setLinkStrip(b: boolean): void
}

const ThemeContext = createContext<ThemeValue | null>(null)

function subscribeOsScheme(onChange: () => void): () => void {
  const mql = window.matchMedia(PREFERS_LIGHT_QUERY)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}
const getOsPrefersLight = () => window.matchMedia(PREFERS_LIGHT_QUERY).matches
const getServerOsPrefersLight = () => false

export function ThemeProvider({
  children,
  onMoodApplied,
}: {
  children: ReactNode
  /** Fires with the mood whenever it is applied while `linkStrip` is on (Phase 2: push to WLED). */
  onMoodApplied?: (m: Mood) => void
}) {
  const [appearance, setAppearance] = useState<Appearance>(() => loadAppearance())
  const osPrefersLight = useSyncExternalStore(subscribeOsScheme, getOsPrefersLight, getServerOsPrefersLight)
  const scheme = resolveScheme(appearance.scheme, { matches: osPrefersLight })

  useLayoutEffect(() => {
    applyAppearance(document.documentElement, appearance, scheme)
  }, [appearance, scheme])

  // Persist only after a user change, so first load never pins the OS-derived defaults.
  const dirty = useRef(false)
  useEffect(() => {
    if (dirty.current) saveAppearance(appearance)
  }, [appearance])

  const onMoodAppliedRef = useRef(onMoodApplied)
  useLayoutEffect(() => {
    onMoodAppliedRef.current = onMoodApplied
  })
  useEffect(() => {
    if (appearance.linkStrip) onMoodAppliedRef.current?.(appearance.mood)
  }, [appearance.mood, appearance.linkStrip])

  const update = useCallback((patch: Partial<Appearance>) => {
    dirty.current = true
    setAppearance((a) => ({ ...a, ...patch }))
  }, [])

  const value = useMemo<ThemeValue>(
    () => ({
      mood: appearance.mood,
      scheme,
      schemePref: appearance.scheme,
      motionPref: appearance.motion,
      linkStrip: appearance.linkStrip,
      setMood: (mood) => update({ mood }),
      setScheme: (s) => update({ scheme: s }),
      setMotionPref: (motion) => update({ motion }),
      setLinkStrip: (linkStrip) => update({ linkStrip }),
    }),
    [appearance, scheme, update],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeValue {
  const v = useContext(ThemeContext)
  if (!v) throw new Error('useTheme() must be used inside <ThemeProvider>')
  return v
}
