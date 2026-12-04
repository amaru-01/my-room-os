/* Slider (DESIGN §4.3): native range input underneath, neumorphic track/fill/thumb on top. */
import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { cx } from './cx'
import { Num } from './Num'

const THUMB_PX = 20

export function Slider({
  label,
  value,
  onChange,
  icon: Icon,
  min = 0,
  max = 100,
  step = 1,
  format,
  disabled = false,
  className,
}: {
  label: string
  value: number
  onChange(v: number): void
  icon?: LucideIcon
  min?: number
  max?: number
  step?: number
  /** Display + aria-valuetext. Default: `${v}%`. */
  format?: (v: number) => string
  disabled?: boolean
  className?: string
}) {
  const labelId = useId()
  const span = max - min
  const pct = span > 0 ? Math.min(Math.max(((value - min) / span) * 100, 0), 100) : 0

  return (
    <div className={cx('slider grid gap-1', disabled && 'opacity-45', className)}>
      <div className="flex items-center justify-between gap-3">
        <span id={labelId} className="flex items-center gap-2 text-[13px] leading-5 font-medium text-2">
          {Icon && <Icon size={16} strokeWidth={2} aria-hidden="true" />}
          {label}
        </span>
        <span className="text-[15px] leading-[22px] font-semibold text-1">
          {format ? <span className="tabular-nums">{format(value)}</span> : <Num value={value} suffix="%" />}
        </span>
      </div>

      <div className="relative flex h-11 items-center">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-labelledby={labelId}
          aria-valuetext={format ? format(value) : `${value}%`}
          onChange={(e) => onChange(Number(e.currentTarget.value))}
          className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer touch-manipulation opacity-0 disabled:cursor-not-allowed"
        />
        <span className="neu-inset pointer-events-none relative block h-2 w-full rounded-full" aria-hidden="true">
          <span className="slider-fill absolute inset-0 rounded-full" style={{ clipPath: `inset(0 ${100 - pct}% 0 0 round 9999px)` }} />
        </span>
        <span
          className={cx(
            'slider-thumb neu neu-face neu-raised-sm pointer-events-none absolute rounded-full border-2 border-accent',
            'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-accent-text',
            'peer-active:scale-110',
          )}
          style={{ width: THUMB_PX, height: THUMB_PX, left: `calc(${pct}% - ${(pct / 100) * THUMB_PX}px)` }}
          aria-hidden="true"
        />
      </div>
    </div>
  )
}
