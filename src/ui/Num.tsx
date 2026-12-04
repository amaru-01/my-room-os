/* Rolling digits via NumberFlow (DESIGN §4.3). Plain text when motion is Off (§6.1). */
import NumberFlow from '@number-flow/react'
import { useMotionLevel } from '../motion/useMotionLevel'
import { cx } from './cx'

export function Num({ value, suffix = '', className }: { value: number; suffix?: string; className?: string }) {
  const level = useMotionLevel()
  const cls = cx('tabular-nums', className)
  if (level === 'off') {
    return (
      <span className={cls}>
        {value}
        {suffix}
      </span>
    )
  }
  return (
    <span className={cls}>
      {/* NumberFlow splits digits into animated spans; screen readers get one clean value instead. */}
      <span aria-hidden="true">
        <NumberFlow value={value} suffix={suffix} />
      </span>
      <span className="sr-only">
        {value}
        {suffix}
      </span>
    </span>
  )
}
