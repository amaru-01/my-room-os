/* Effective motion level: the stored preference, capped by the OS reduced-motion setting (DESIGN §6.1). */
import { useSyncExternalStore } from 'react'
import { useTheme } from '../theme/ThemeContext'
import type { MotionPref } from '../theme/storage'

export type MotionLevel = 'full' | 'calm' | 'off'

/** OS "reduce motion" lowers Full to Calm; it never raises Off. */
export function resolveMotionLevel(pref: MotionPref, osReduced: boolean): MotionLevel {
  if (pref === 'full' && osReduced) return 'calm'
  return pref
}

const QUERY = '(prefers-reduced-motion: reduce)'

function subscribe(onChange: () => void): () => void {
  const mql = window.matchMedia(QUERY)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

const getOsReduced = () => window.matchMedia(QUERY).matches
const getServerOsReduced = () => false

/** True while the OS asks for reduced motion. */
export function useOsReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getOsReduced, getServerOsReduced)
}

export function useMotionLevel(): MotionLevel {
  const { motionPref } = useTheme()
  return resolveMotionLevel(motionPref, useOsReducedMotion())
}
