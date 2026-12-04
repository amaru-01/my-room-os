/* Switch (DESIGN §4.2) with C7 motion: squash/stretch knob, tint sweep, ignition halo. */
import { animate, motion, useMotionValue, useTransform, useVelocity } from 'motion/react'
import { useEffect, useId, type ReactNode } from 'react'
import { easeCurve, springs } from '../motion/springs'
import { useMotionLevel } from '../motion/useMotionLevel'
import { cx } from './cx'

/** Track 54 − knob 24 − 2 × 3px inset. */
const TRAVEL = 24
/** Knob speed (px/s) at which squash/stretch peaks. */
const PEAK_V = 320

export function Toggle({
  label,
  checked,
  onChange,
  hideLabel = false,
  iconOn,
  iconOff,
  className,
}: {
  label: string
  checked: boolean
  onChange(v: boolean): void
  hideLabel?: boolean
  iconOn?: ReactNode
  iconOff?: ReactNode
  className?: string
}) {
  const level = useMotionLevel()
  const labelId = useId()

  const x = useMotionValue(checked ? TRAVEL : 0)
  const v = useVelocity(x)
  const scaleX = useTransform(v, [-PEAK_V, 0, PEAK_V], [1.22, 1, 1.22], { clamp: true })
  const scaleY = useTransform(v, [-PEAK_V, 0, PEAK_V], [0.86, 1, 0.86], { clamp: true })

  useEffect(() => {
    const target = checked ? TRAVEL : 0
    if (level === 'off') {
      x.jump(target)
      return
    }
    const controls = animate(x, target, springs.snappy)
    return () => controls.stop()
  }, [checked, level, x])

  const halo =
    level === 'off'
      ? { duration: 0 }
      : checked
        ? level === 'full'
          ? { duration: 0.5, ease: easeCurve.light, times: [0, 0.6, 1] }
          : { duration: 0.2 }
        : { duration: 0.3, ease: easeCurve.powerDown }

  return (
    <span className={cx('inline-flex items-center gap-3', className)}>
      {!hideLabel && (
        <span id={labelId} className="text-[15px] leading-[22px] font-medium text-1">
          {label}
        </span>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={hideLabel ? undefined : labelId}
        aria-label={hideLabel ? label : undefined}
        data-on={checked ? '' : undefined}
        data-motion={level}
        onClick={() => onChange(!checked)}
        className="toggle relative inline-grid h-11 min-w-11 cursor-pointer touch-manipulation place-items-center rounded-full"
      >
        <span className="neu-inset relative block h-[30px] w-[54px] rounded-full">
          <span className="toggle-tint absolute inset-0 rounded-full" aria-hidden="true" />
          <motion.span
            className="toggle-knob absolute top-[3px] left-[3px] grid size-6 place-items-center rounded-full"
            style={{ x, scaleX: level === 'full' ? scaleX : 1, scaleY: level === 'full' ? scaleY : 1 }}
            aria-hidden="true"
          >
            <motion.span
              className="toggle-halo absolute inset-0 rounded-full"
              initial={false}
              animate={
                checked
                  ? level === 'full'
                    ? { opacity: [0, 1, 1], scale: [0.4, 1.2, 1] }
                    : { opacity: 1, scale: 1 }
                  : { opacity: 0, scale: 0.6 }
              }
              transition={halo}
            />
            {(iconOn || iconOff) && (
              <span className="relative grid place-items-center">{checked ? iconOn : iconOff}</span>
            )}
          </motion.span>
        </span>
      </button>
    </span>
  )
}
