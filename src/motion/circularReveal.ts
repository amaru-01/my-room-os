/* Circular view-transition reveal (DESIGN §6.3 C1 scheme flip, C2 mood ripple). */
import { flushSync } from 'react-dom'
import { ease } from './springs'
import type { MotionLevel } from './useMotionLevel'

interface RunningTransition {
  ready: Promise<void>
  finished: Promise<void>
  skipTransition(): void
}

type StartViewTransition = (update: () => void) => RunningTransition

let running: RunningTransition | null = null

/**
 * Applies `update` behind a circle growing from `origin` (viewport px).
 * Without the View Transitions API, or below Full motion, `update` runs at once
 * and the `@property` colour transitions do the cross-fade. A reveal started
 * while another runs skips the old one to its end state first.
 */
export async function circularReveal(
  update: () => void,
  origin: { x: number; y: number },
  { level, durationMs = 700 }: { level: MotionLevel; durationMs?: number },
): Promise<void> {
  const start = (document as { startViewTransition?: StartViewTransition }).startViewTransition

  running?.skipTransition()
  running = null

  if (level !== 'full' || typeof start !== 'function') {
    update()
    return
  }

  const t = start.call(document, () => flushSync(update))
  running = t
  try {
    await t.ready
    if (running !== t) return // superseded before it got to animate

    const { x, y } = origin
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const root = document.documentElement
    const timing = {
      duration: durationMs,
      easing: ease.light,
      fill: 'both' as const,
    }
    root.animate(
      {
        clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`],
      },
      { ...timing, pseudoElement: '::view-transition-new(root)' },
    )
    root.animate(
      {
        transform: ['scale(1)', 'scale(0.985)'],
        filter: ['brightness(1)', 'brightness(0.9)'],
      },
      { ...timing, pseudoElement: '::view-transition-old(root)' },
    )
    await t.finished
  } catch {
    // A skipped transition rejects `ready`; the update has still been applied.
  } finally {
    if (running === t) running = null
  }
}
