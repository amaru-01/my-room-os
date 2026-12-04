/* Segmented control (DESIGN §4.4): radiogroup with roving focus and a liquid pill (layoutId + scaleX stretch). */
import type { LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useRef, type KeyboardEvent } from 'react'
import { springs } from '../motion/springs'
import { useMotionLevel } from '../motion/useMotionLevel'
import { cx } from './cx'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  icon?: LucideIcon
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  layout = 'row',
  layoutId,
  className,
}: {
  label: string
  value: T
  options: readonly SegmentOption<NoInfer<T>>[]
  onChange(v: NoInfer<T>): void
  layout?: 'row' | 'grid-2x2'
  /** Unique per instance: the pill glides between segments of this group only. */
  layoutId: string
  className?: string
}) {
  const level = useMotionLevel()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const n = options.length
  const current = Math.max(
    options.findIndex((o) => o.value === value),
    0,
  )
  const grid = layout === 'grid-2x2'

  const onKeyDown = (e: KeyboardEvent) => {
    const rowStep = grid ? 2 : 1
    const delta: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: rowStep,
      ArrowUp: -rowStep,
    }
    let next: number
    if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = n - 1
    else if (e.key in delta) next = (current + delta[e.key] + n) % n
    else return
    e.preventDefault()
    onChange(options[next].value)
    refs.current[next]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cx(
        'neu-inset grid gap-1 p-1',
        grid ? 'grid-cols-2 rounded-[18px]' : 'auto-cols-fr grid-flow-col rounded-full',
        className,
      )}
    >
      {options.map((o, i) => {
        const selected = i === current
        const Icon = o.icon
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cx(
              'relative inline-flex min-h-11 cursor-pointer touch-manipulation items-center justify-center gap-1.5 px-3',
              'text-[13px] leading-5 font-semibold transition-colors duration-200',
              grid ? 'rounded-[14px]' : 'rounded-full',
              selected ? 'text-accent-on' : 'text-2 hover:text-1',
            )}
          >
            {selected &&
              (level === 'off' ? (
                <span className={cx('segment-pill absolute inset-0', grid ? 'rounded-[14px]' : 'rounded-full')} />
              ) : (
                <motion.span
                  layoutId={layoutId}
                  transition={springs.snappy}
                  className={cx('absolute inset-0', grid ? 'rounded-[14px]' : 'rounded-full')}
                >
                  <motion.span
                    className={cx('segment-pill absolute inset-0', grid ? 'rounded-[14px]' : 'rounded-full')}
                    initial={level === 'full' ? { scaleX: 1.18 } : false}
                    animate={{ scaleX: 1 }}
                    transition={springs.snappy}
                  />
                </motion.span>
              ))}
            {Icon && <Icon size={16} strokeWidth={2} aria-hidden="true" className="relative" />}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}
