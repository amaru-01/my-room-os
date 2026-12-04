/* One requestAnimationFrame for the whole app (DESIGN §6.4). Paused while the tab is hidden. */
import { useEffect, useRef, type RefObject } from 'react'

export type FrameCallback = (t: number, dt: number) => void

interface Entry {
  cb: FrameCallback
  /** Minimum ms between calls; 0 = every frame. */
  interval: number
  /** Time of the last call, or null before the first (or after a resume). */
  last: number | null
}

const entries = new Set<Entry>()
let rafId: number | null = null

/** Half a 60Hz frame of slack, so 15fps lands on every 4th frame instead of every 5th. */
const SLACK_MS = 8

function tick(t: number) {
  rafId = null
  if (document.hidden) return
  for (const e of [...entries]) {
    if (!entries.has(e)) continue // removed by an earlier callback this frame
    if (e.last !== null && e.interval > 0 && t - e.last < e.interval - SLACK_MS) continue
    const dt = e.last === null ? 0 : t - e.last
    e.last = t
    e.cb(t, dt)
  }
  schedule()
}

function schedule() {
  if (rafId === null && entries.size > 0 && !document.hidden) rafId = requestAnimationFrame(tick)
}

function stop() {
  if (rafId !== null) cancelAnimationFrame(rafId)
  rafId = null
}

let visibilityBound = false
function bindVisibility() {
  if (visibilityBound || typeof document === 'undefined') return
  visibilityBound = true
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return stop()
    // Resume without a giant dt spanning the hidden period.
    for (const e of entries) e.last = null
    schedule()
  })
}

export const frameLoop = {
  add(cb: FrameCallback, opts: { fps?: number } = {}): () => void {
    bindVisibility()
    const entry: Entry = {
      cb,
      interval: opts.fps ? 1000 / opts.fps : 0,
      last: null,
    }
    entries.add(entry)
    schedule()
    return () => {
      entries.delete(entry)
      if (entries.size === 0) stop()
    }
  },
}

/**
 * Runs `cb` on the shared loop while mounted and enabled. Given a `ref`, it also
 * pauses while the element is off-screen. The latest `cb` is always called.
 */
export function useFrame(
  cb: FrameCallback,
  { fps, enabled = true, ref }: { fps?: number; enabled?: boolean; ref?: RefObject<Element | null> } = {},
): void {
  const cbRef = useRef(cb)
  useEffect(() => {
    cbRef.current = cb
  })

  useEffect(() => {
    if (!enabled) return
    let off: (() => void) | null = null
    const start = () => {
      off ??= frameLoop.add((t, dt) => cbRef.current(t, dt), { fps })
    }
    const pause = () => {
      off?.()
      off = null
    }

    const el = ref?.current
    if (!el) {
      start()
      return pause
    }
    start() // visible until the observer says otherwise
    const io = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? start() : pause()))
    io.observe(el)
    return () => {
      io.disconnect()
      pause()
    }
  }, [enabled, fps, ref])
}
