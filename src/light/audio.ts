/* Simulated audio bands (DESIGN §6.3 C12). Pure functions of t, shared by the Spectrum and Light sync,
   so the strip pulses exactly with the bass bars. */
import type { Pct } from '../room/types'

export const BANDS = 12
const BEAT_HZ = 2

/** Kick-drum envelope, 0–1: sharp attack on each beat, cubic decay. */
function kick(t: number): number {
  const phase = ((t / 1000) * BEAT_HZ) % 1
  return (1 - phase) ** 3
}

/** Bass level 0–1, scaled by volume. */
export function bassLevel(t: number, volume: Pct): number {
  const v = Math.min(100, Math.max(0, volume)) / 100
  return v * (0.65 * kick(t) + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.0031)))
}

/** Writes BANDS levels (0–1) into `out`. Low bands follow the kick; highs shimmer faster. */
export function audioBands(out: Float32Array, t: number, volume: Pct): void {
  const v = Math.min(100, Math.max(0, volume)) / 100
  const k = kick(t)
  for (let i = 0; i < BANDS; i++) {
    const x = i / (BANDS - 1)
    const noise = 0.5 + 0.5 * Math.sin(t * (0.004 + x * 0.011) + i * 1.7) * Math.sin(t * 0.0023 + i * 0.6)
    const weight = 1 - 0.45 * x // highs sit lower, like a real mix
    out[i] = v * weight * (0.25 + 0.75 * ((1 - x) * k * 0.7 + (0.3 + 0.7 * x) * noise))
  }
}

/** Static bar shape for Calm/Off: the spectrum at rest, scaled by volume. */
export function restingBands(out: Float32Array, volume: Pct): void {
  const v = Math.min(100, Math.max(0, volume)) / 100
  for (let i = 0; i < BANDS; i++) out[i] = v * (0.75 - 0.4 * (i / (BANDS - 1)))
}

/** Brightness multiplier for Light sync: 0.55–1 with the bass. */
export function syncGain(t: number, volume: Pct): number {
  return 0.55 + 0.45 * bassLevel(t, volume)
}
