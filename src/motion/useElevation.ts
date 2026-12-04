/* Press physics (DESIGN §6.3 C8): --elev sinks on press and returns on release, without re-rendering. */
import { useCallback, type CSSProperties } from 'react'

export function useElevation(
  rest: number,
  pressed = -0.6,
): {
  ref: (el: HTMLElement | null) => (() => void) | void
  style: CSSProperties
} {
  const ref = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return
      const down = () => {
        el.style.setProperty('--elev', String(pressed))
        el.setAttribute('data-pressed', '')
      }
      const up = () => {
        el.style.setProperty('--elev', String(rest))
        el.removeAttribute('data-pressed')
      }
      el.addEventListener('pointerdown', down)
      el.addEventListener('pointerup', up)
      el.addEventListener('pointercancel', up)
      el.addEventListener('pointerleave', up)
      return () => {
        el.removeEventListener('pointerdown', down)
        el.removeEventListener('pointerup', up)
        el.removeEventListener('pointercancel', up)
        el.removeEventListener('pointerleave', up)
      }
    },
    [rest, pressed],
  )
  return { ref, style: { '--elev': rest } as CSSProperties }
}
