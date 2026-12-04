/* 12-bar audio spectrum (DESIGN §6.3 C12): canvas at 30fps on Full; static bars at the volume on Calm/Off. */
import { useEffect, useRef } from 'react'
import { useFrame } from '../../motion/frameLoop'
import { useMotionLevel } from '../../motion/useMotionLevel'
import type { Pct } from '../../room/types'
import { cx } from '../../ui/cx'
import { audioBands, BANDS, restingBands } from '../../light/audio'

const HEIGHT_PX = 32
const GAP_PX = 4
const MAX_DPR = 2

export function Spectrum({ volume, on, className }: { volume: Pct; on: boolean; className?: string }) {
  const level = useMotionLevel()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bands = useRef(new Float32Array(BANDS))
  const width = useRef(0)
  const colors = useRef({ bar: 'transparent', idle: 'transparent' })
  const live = level === 'full' && on

  const draw = (t: number) => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx || width.current === 0) return
    if (live) audioBands(bands.current, t, volume)
    else restingBands(bands.current, on ? volume : 0)
    const w = width.current
    const barW = (w - GAP_PX * (BANDS - 1)) / BANDS
    ctx.clearRect(0, 0, w, HEIGHT_PX)
    for (let i = 0; i < BANDS; i++) {
      const h = Math.max(3, bands.current[i] * HEIGHT_PX)
      const x = i * (barW + GAP_PX)
      ctx.fillStyle = on ? colors.current.bar : colors.current.idle
      ctx.beginPath()
      ctx.roundRect(x, HEIGHT_PX - h, barW, h, Math.min(2, barW / 2))
      ctx.fill()
    }
  }
  const drawRef = useRef(draw)
  useEffect(() => {
    drawRef.current = draw
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      width.current = canvas.clientWidth
      canvas.width = Math.round(width.current * dpr)
      canvas.height = Math.round(HEIGHT_PX * dpr)
      canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
      const cs = getComputedStyle(canvas)
      colors.current = {
        bar: cs.getPropertyValue('--accent-primary').trim() || 'transparent',
        idle: cs.getPropertyValue('--hairline').trim() || 'transparent',
      }
      drawRef.current(performance.now())
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(canvas)
    // Accent changes with the mood; re-read it when <html> style changes.
    const mo = new MutationObserver(fit)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-scheme'] })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [])

  // Static modes redraw on state changes only.
  useEffect(() => {
    if (!live) drawRef.current(0)
  }, [live, volume, on])

  useFrame((t) => drawRef.current(t), { fps: 30, enabled: live, ref: canvasRef })

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cx('spectrum block w-full', className)}
      style={{ height: HEIGHT_PX }}
    />
  )
}
