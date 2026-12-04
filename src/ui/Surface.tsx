/* Neumorphic slab (DESIGN §1.2–1.3). `tilt` adds pointer tilt + sheen on Full motion (C8). */
import { createElement, useRef, type ReactNode } from 'react'
import { useTilt } from '../motion/useTilt'
import { cx } from './cx'

export type Depth = 'raised' | 'raised-sm' | 'flush' | 'inset'

type SurfaceTag = 'div' | 'section' | 'article' | 'li' | 'header' | 'aside'

const DEPTH: Record<Depth, string> = {
  raised: 'neu-face neu-raised',
  'raised-sm': 'neu-face neu-raised-sm',
  flush: 'neu-face neu-flush',
  inset: 'neu-inset',
}

export function Surface({
  as = 'div',
  depth,
  tilt = false,
  className,
  children,
}: {
  as?: SurfaceTag
  depth: Depth
  tilt?: boolean
  className?: string
  children?: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  useTilt(ref, { enabled: tilt })
  return createElement(as, { ref, className: cx(DEPTH[depth], tilt && 'surface-tilt', className) }, children)
}
