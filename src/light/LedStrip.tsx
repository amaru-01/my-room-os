/* LED strip preview (DESIGN §4.9, C5): 60 beads on a canvas with an additive bloom pass.
   Draws real frames when the transport streams them (Phase 2); otherwise runs renderEffect(). */
import { useEffect, useRef } from 'react'
import { useFrame } from '../motion/frameLoop'
import { useMotionLevel, type MotionLevel } from '../motion/useMotionLevel'
import { useLedFrames, useRoomState } from '../room/useRoomState'
import { cx } from '../ui/cx'
import { syncGain } from './audio'
import { renderEffect } from './effects'

const BEAD_PX = 6
const HEIGHT_PX = 24
const MAX_DPR = 2
const FPS: Record<MotionLevel, number> = { full: 60, calm: 15, off: 0 }

export function LedStrip({ count = 60, className }: { count?: number; className?: string }) {
  const wled = useRoomState((s) => s.wled)
  const audio = useRoomState((s) => s.audio)
  const leds = useLedFrames()
  const level = useMotionLevel()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const buf = useRef(new Uint8ClampedArray(count * 3))
  /** Latest streamed frame (Phase 2), else null. */
  const real = useRef<Uint8Array | null>(null)
  /** CSS width of the canvas; 0 until measured. */
  const width = useRef(0)
  /** Unlit bead colour, read from the `--hairline` token. */
  const unlit = useRef('transparent')

  const draw = (t: number) => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || width.current === 0) return
    let rgb: ArrayLike<number>
    let n: number
    if (real.current) {
      rgb = real.current
      n = Math.floor(real.current.length / 3)
    } else {
      if (buf.current.length !== count * 3) buf.current = new Uint8ClampedArray(count * 3)
      // C12 Light sync: the strip pulses with the bass (Full only; Calm has no ambient loops).
      const sync = level === 'full' && audio.on && audio.lightSync
      const brightness = sync ? Math.round(wled.brightness * syncGain(t, audio.volume)) : wled.brightness
      renderEffect(buf.current, { ...wled, brightness, t, n: count })
      rgb = buf.current
      n = count
    }
    paint(ctx, rgb, n, width.current, unlit.current)
  }
  /** Effects below call the latest `draw` (it reads the current props). */
  const drawRef = useRef(draw)
  useEffect(() => {
    drawRef.current = draw
  })

  // Size the backing store to the element (DPR capped at 2).
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      width.current = canvas.clientWidth
      canvas.width = Math.round(width.current * dpr)
      canvas.height = Math.round(HEIGHT_PX * dpr)
      canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
      unlit.current = getComputedStyle(canvas).getPropertyValue('--hairline').trim() || 'transparent'
      drawRef.current(performance.now())
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [])

  // Phase 2: real frames from the hub.
  useEffect(() => {
    if (!leds) return
    const off = leds((frame) => {
      real.current = frame
      if (level === 'off') drawRef.current(0)
    })
    return () => {
      off()
      real.current = null
    }
  }, [leds, level])

  // Off: one static frame, redrawn only when the strip state changes.
  useEffect(() => {
    if (level === 'off') drawRef.current(0)
  }, [level, wled, count])

  useFrame((t) => draw(t), { fps: FPS[level] || undefined, enabled: level !== 'off', ref: canvasRef })

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cx('led-strip block w-full', className)}
      style={{ height: HEIGHT_PX }}
    />
  )
}

function paint(ctx: CanvasRenderingContext2D, rgb: ArrayLike<number>, n: number, w: number, unlit: string) {
  ctx.globalCompositeOperation = 'source-over'
  ctx.clearRect(0, 0, w, HEIGHT_PX)
  if (n === 0) return
  const pitch = w / n
  const cy = HEIGHT_PX / 2
  // 6px beads, shrunk on narrow strips so neighbours never touch.
  const r = Math.max(1, Math.min(BEAD_PX, pitch - 1)) / 2

  // Unlit housings.
  ctx.fillStyle = unlit
  for (let i = 0; i < n; i++) bead(ctx, pitch * (i + 0.5), cy, r)

  // Bloom pass: additive soft discs.
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < n; i++) {
    const R = rgb[i * 3]
    const G = rgb[i * 3 + 1]
    const B = rgb[i * 3 + 2]
    if (R + G + B < 6) continue
    const x = pitch * (i + 0.5)
    const glow = ctx.createRadialGradient(x, cy, 0, x, cy, BEAD_PX * 1.8)
    glow.addColorStop(0, `rgb(${R} ${G} ${B} / 0.55)`)
    glow.addColorStop(1, `rgb(${R} ${G} ${B} / 0)`)
    ctx.fillStyle = glow
    ctx.fillRect(x - BEAD_PX * 1.8, cy - BEAD_PX * 1.8, BEAD_PX * 3.6, BEAD_PX * 3.6)
  }

  // Bead cores.
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgb(${rgb[i * 3]} ${rgb[i * 3 + 1]} ${rgb[i * 3 + 2]})`
    bead(ctx, pitch * (i + 0.5), cy, r)
  }
  ctx.globalCompositeOperation = 'source-over'
}

function bead(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x - r, y - r, r * 2, r * 2, r)
  ctx.fill()
}
