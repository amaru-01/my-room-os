/* Pointer tilt + specular sheen position (DESIGN §6.3 C8). Full motion and fine pointers only. */
import { useSpring } from 'motion/react'
import { useEffect, type RefObject } from 'react'
import { springs } from './springs'
import { useMotionLevel } from './useMotionLevel'

const { stiffness, damping } = springs.soft

/** Sets --tilt-x / --tilt-y (deg) and --mx / --my (%) on the element through springs, with no re-renders. */
export function useTilt(
  ref: RefObject<HTMLElement | null>,
  { max = 3, enabled = true }: { max?: number; enabled?: boolean } = {},
): void {
  const level = useMotionLevel()
  const tiltX = useSpring(0, { stiffness, damping })
  const tiltY = useSpring(0, { stiffness, damping })
  const mx = useSpring(50, { stiffness, damping })
  const my = useSpring(50, { stiffness, damping })

  useEffect(() => {
    const el = ref.current
    if (!el || !enabled || level !== 'full' || !window.matchMedia('(pointer: fine)').matches) return

    const unsubs = [
      tiltX.on('change', (v) => el.style.setProperty('--tilt-x', `${v}deg`)),
      tiltY.on('change', (v) => el.style.setProperty('--tilt-y', `${v}deg`)),
      mx.on('change', (v) => el.style.setProperty('--mx', `${v}%`)),
      my.on('change', (v) => el.style.setProperty('--my', `${v}%`)),
    ]

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return
      const nx = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1)
      const ny = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1)
      tiltX.set((0.5 - ny) * 2 * max) // top edge tips toward the viewer
      tiltY.set((nx - 0.5) * 2 * max)
      mx.set(nx * 100)
      my.set(ny * 100)
    }
    const leave = () => {
      tiltX.set(0)
      tiltY.set(0)
      mx.set(50)
      my.set(50)
    }

    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
      unsubs.forEach((u) => u())
      for (const p of ['--tilt-x', '--tilt-y', '--mx', '--my']) el.style.removeProperty(p)
      leave()
    }
  }, [ref, enabled, level, max, tiltX, tiltY, mx, my])
}
