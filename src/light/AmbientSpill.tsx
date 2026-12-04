/* Ambient light spill (DESIGN §6.3 C4): the strip's light reflecting on the screen behind the hero card.
   A half-scale canvas under a CSS blur. Per-frame values never touch React state. The parent must be
   positioned; it receives `--rim-angle` while the strip chases. */
import { animate, useMotionValue } from 'motion/react'
import { useEffect, useRef } from 'react'
import { useFrame } from '../motion/frameLoop'
import { easeCurve } from '../motion/springs'
import { useMotionLevel } from '../motion/useMotionLevel'
import { useRoomState } from '../room/useRoomState'
import { cx } from '../ui/cx'
import { syncGain } from './audio'
import { ambientParams, rotateHue } from './effects'

const SCALE = 0.5
const DRAIN_S = 0.6
const PEAK_ALPHA = 0.55

export function AmbientSpill({ className }: { className?: string }) {
  const wled = useRoomState((s) => s.wled)
  const audio = useRoomState((s) => s.audio)
  const level = useMotionLevel()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  /** 0–1 power envelope: drains over 600ms when the strip turns off. */
  const env = useMotionValue(wled.on ? 1 : 0)
  const live = level === 'full'

  const draw = (t: number) => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    // Envelope carries power; params carry colour and effect modulation.
    const p = ambientParams({ ...wled, on: true }, live ? t : 0)
    // C12 Light sync: the spill pulses with the bass.
    const gain = live && audio.on && audio.lightSync ? syncGain(t, audio.volume) : 1
    paint(ctx, canvas.width, canvas.height, p, env.get() * gain, live ? t : 0, wled.effect === 'aurora')
    const host = canvas.parentElement
    if (host) {
      if (live && wled.effect === 'chase' && wled.on) host.style.setProperty('--rim-angle', `${p.rimAngle}deg`)
      else host.style.removeProperty('--rim-angle')
    }
  }
  const drawRef = useRef(draw)
  useEffect(() => {
    drawRef.current = draw
  })

  // Power envelope: power-down curve out, light curve in.
  useEffect(() => {
    const c = animate(env, wled.on ? 1 : 0, {
      duration: level === 'off' ? 0 : DRAIN_S,
      ease: wled.on ? easeCurve.light : easeCurve.powerDown,
    })
    return () => c.stop()
  }, [env, wled.on, level])

  // Size the half-scale backing store.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const fit = () => {
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * SCALE))
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * SCALE))
      drawRef.current(performance.now())
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [level])

  // Calm: static spill, redrawn on state changes and while the envelope moves.
  useEffect(() => {
    if (live || level === 'off') return
    drawRef.current(0)
    return env.on('change', () => drawRef.current(0))
  }, [live, level, env, wled])

  // Leave no stale rim angle behind.
  useEffect(() => {
    const host = canvasRef.current?.parentElement
    return () => {
      host?.style.removeProperty('--rim-angle')
    }
  }, [level])

  useFrame((t) => drawRef.current(t), { enabled: live, ref: canvasRef })

  if (level === 'off') return null
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cx('ambient-spill pointer-events-none absolute -inset-[12%] -z-10 h-[124%] w-[124%]', className)}
    />
  )
}

function paint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  p: ReturnType<typeof ambientParams>,
  envelope: number,
  t: number,
  aurora: boolean,
) {
  ctx.clearRect(0, 0, w, h)
  const alpha = PEAK_ALPHA * p.intensity * envelope
  if (alpha <= 0.001) return
  const big = Math.max(w, h)

  if (!aurora) {
    blob(ctx, w / 2, h / 2, big * 0.6, p.r, p.g, p.b, alpha)
    return
  }
  // Aurora: two blobs on Lissajous paths, hue-shifted in opposite directions.
  const s = t / 1000
  const a = rotateHue(p.r, p.g, p.b, p.hueShift)
  const b = rotateHue(p.r, p.g, p.b, -p.hueShift)
  ctx.globalCompositeOperation = 'lighter'
  blob(
    ctx,
    w * (0.5 + 0.26 * Math.sin(s * 0.7)),
    h * (0.5 + 0.2 * Math.sin(s * 1.1 + 1)),
    big * 0.45,
    a[0],
    a[1],
    a[2],
    alpha * 0.8,
  )
  blob(
    ctx,
    w * (0.5 + 0.26 * Math.sin(s * 0.9 + 2)),
    h * (0.5 + 0.2 * Math.sin(s * 0.6)),
    big * 0.45,
    b[0],
    b[1],
    b[2],
    alpha * 0.8,
  )
  ctx.globalCompositeOperation = 'source-over'
}

function blob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  R: number,
  G: number,
  B: number,
  a: number,
) {
  const c = `${Math.round(R)} ${Math.round(G)} ${Math.round(B)}`
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgb(${c} / ${a})`)
  g.addColorStop(1, `rgb(${c} / 0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}
