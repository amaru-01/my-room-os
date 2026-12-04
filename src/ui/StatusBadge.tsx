/* 8px dot + caption (DESIGN §4.8). The dot pulses only on Full motion. */
import type { ReactNode } from 'react'
import { useMotionLevel } from '../motion/useMotionLevel'

export type Tone = 'live' | 'ok' | 'warn' | 'fault' | 'muted'

export function StatusBadge({ tone, children, pulse = false }: { tone: Tone; children: ReactNode; pulse?: boolean }) {
  const level = useMotionLevel()
  const animate = pulse && level === 'full'
  return (
    <span
      className="status-badge inline-flex items-center gap-2 text-[13px] leading-5 font-medium text-2"
      data-tone={tone}
      data-pulse={animate ? '' : undefined}
    >
      <span className="status-dot" aria-hidden="true" />
      {children}
    </span>
  )
}
