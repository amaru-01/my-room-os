/* Round icon button (DESIGN §4.5) with press physics (C8). `repeat` auto-repeats while held. */
import type { LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useElevation } from '../motion/useElevation'
import { cx } from './cx'

/** Hold this long before auto-repeat starts, then repeat at this interval. */
export const REPEAT_DELAY_MS = 400
export const REPEAT_EVERY_MS = 120

const SIZE = { 44: 'size-11', 48: 'size-12', 56: 'size-14' } as const
const ICON = { 44: 18, 48: 20, 56: 24 } as const

export function IconButton({
  label,
  icon: Icon,
  onPress,
  repeat = false,
  size = 48,
  active,
  className,
}: {
  label: string
  icon: LucideIcon
  onPress(): void
  repeat?: boolean
  size?: 44 | 48 | 56
  /** Given: renders as a toggle button with aria-pressed. */
  active?: boolean
  className?: string
}) {
  const { ref, style } = useElevation(0.55)
  const timers = useRef<{ delay?: ReturnType<typeof setTimeout>; every?: ReturnType<typeof setInterval> }>({})
  /** Set when a pointer press already fired onPress, so the click that follows is swallowed. */
  const pointerFired = useRef(false)
  const onPressRef = useRef(onPress)
  useEffect(() => {
    onPressRef.current = onPress
  })

  const stop = () => {
    clearTimeout(timers.current.delay)
    clearInterval(timers.current.every)
    timers.current = {}
  }
  useEffect(() => stop, [])

  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      aria-pressed={active}
      data-active={active ? '' : undefined}
      style={style}
      className={cx(
        'neu neu-face neu-press inline-grid shrink-0 cursor-pointer place-items-center rounded-full text-2',
        'touch-manipulation select-none data-[active]:text-accent',
        SIZE[size],
        className,
      )}
      onPointerDown={(e) => {
        if (!repeat || e.button !== 0) return
        pointerFired.current = true
        onPressRef.current()
        stop()
        timers.current.delay = setTimeout(() => {
          timers.current.every = setInterval(() => onPressRef.current(), REPEAT_EVERY_MS)
        }, REPEAT_DELAY_MS)
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onPointerLeave={stop}
      onKeyDown={() => {
        pointerFired.current = false // a press dragged off the button never got its click
      }}
      onClick={(e) => {
        if (pointerFired.current || (repeat && e.detail > 0)) {
          pointerFired.current = false
          return
        }
        onPressRef.current()
      }}
    >
      <Icon size={ICON[size]} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}
