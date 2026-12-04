/* Wattage sparkline (DESIGN §6.3 C11): the path morphs on each tick (CSS `d` transition, Full only). */
import { useMotionLevel } from '../../motion/useMotionLevel'
import { cx } from '../../ui/cx'

const W = 100
const H = 28

export function sparkPath(values: readonly number[], max: number): string {
  if (values.length === 0) return `M0 ${H} L${W} ${H}`
  const top = Math.max(max, 1)
  const step = values.length > 1 ? W / (values.length - 1) : 0
  return values
    .map((v, i) => {
      const y = H - (Math.min(Math.max(v, 0), top) / top) * (H - 2) - 1
      return `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(2)} ${y.toFixed(2)}`
    })
    .join(' ')
}

export function Sparkline({ values, max, className }: { values: readonly number[]; max: number; className?: string }) {
  const level = useMotionLevel()
  const d = sparkPath(values, max)
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      data-motion={level}
      className={cx('sparkline block h-7 w-full overflow-visible', className)}
    >
      <path d={d} fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
