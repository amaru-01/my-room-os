import type { Hex } from './color'

/** A mood is the accent identity of the UI (DESIGN §2.2). */
export interface Mood {
  id: string
  name: string
  primary: Hex
  /** Optional; derived as primary hue −55° when unset (DESIGN §2.1). */
  secondary?: Hex
  /** Halo strength 0.2–0.8. */
  glow: number
}

export const PRESETS: readonly Mood[] = [
  { id: 'obsidian-violet', name: 'Obsidian Violet', primary: '#8c6bf9', secondary: '#60c8fa', glow: 0.6 },
  { id: 'cyber-cyan', name: 'Cyber Cyan', primary: '#22d3ee', secondary: '#f472b6', glow: 0.55 },
  { id: 'warm-amber', name: 'Warm Amber / Night', primary: '#f59e0b', secondary: '#fb7185', glow: 0.32 },
  { id: 'emerald-focus', name: 'Emerald Focus', primary: '#10b981', secondary: '#38bdf8', glow: 0.45 },
  { id: 'crimson-synth', name: 'Crimson Synth', primary: '#f43f5e', secondary: '#a855f7', glow: 0.5 },
]

export const DEFAULT_MOOD: Mood = PRESETS[0]
