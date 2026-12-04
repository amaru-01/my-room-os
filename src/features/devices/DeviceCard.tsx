/* Device card shell (DESIGN §4.6): raised slab, 52px inset icon well, primary control top-right.
   `layoutId={id}` drives the Home ⇄ Devices morph; `data-device={id}` is the scene-packet target (C10). */
import type { LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useId, useRef, type ReactNode } from 'react'
import { springs } from '../../motion/springs'
import { useMotionLevel } from '../../motion/useMotionLevel'
import { useTilt } from '../../motion/useTilt'
import type { DeviceKey } from '../../room/types'
import { cx } from '../../ui/cx'

export type CardVariant = 'compact' | 'expanded'

export function DeviceCard({
  id,
  icon: Icon,
  title,
  subtitle,
  active,
  action,
  children,
  variant,
  lightCone = false,
  anim,
  className,
}: {
  id: DeviceKey
  icon: LucideIcon
  title: string
  subtitle: ReactNode
  active: boolean
  /** Primary control, top-right. */
  action?: ReactNode
  children?: ReactNode
  variant: CardVariant
  /** Lamps: an emitted light cone below the icon while on (C7). */
  lightCone?: boolean
  /** Transient choreography marker, e.g. `trip` (C11). Exposed as `data-anim`. */
  anim?: string
  className?: string
}) {
  const level = useMotionLevel()
  const ref = useRef<HTMLElement>(null)
  const titleId = useId()
  useTilt(ref, { enabled: variant === 'compact' })

  return (
    <motion.article
      ref={ref}
      layoutId={level === 'off' ? undefined : id}
      transition={springs.soft}
      data-device={id}
      data-variant={variant}
      data-on={active ? '' : undefined}
      data-anim={anim}
      data-motion={level}
      aria-labelledby={titleId}
      className={cx(
        'device-card neu-face neu-raised surface-tilt relative flex flex-col gap-4 rounded-card p-[18px]',
        className,
      )}
    >
      <header className="flex items-start gap-3">
        <span className="icon-well neu-inset relative grid size-[52px] shrink-0 place-items-center rounded-full">
          <Icon size={22} strokeWidth={2} aria-hidden="true" className="device-icon" />
          {lightCone && <span className="light-cone" aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1 pt-1">
          <h3 id={titleId} className="text-[17px] leading-6 font-semibold text-1">
            {title}
          </h3>
          <p className="truncate text-[13px] leading-5 font-medium text-2">{subtitle}</p>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      {children}
    </motion.article>
  )
}
