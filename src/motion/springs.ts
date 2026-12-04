/* Motion tokens (DESIGN §6.2). Springs are Motion transition objects; eases are CSS/WAAPI strings. */

export const springs = {
  /** Knobs, pills, dock indicator. */
  snappy: { type: 'spring', stiffness: 520, damping: 34 },
  /** Cards, views, tilt. */
  soft: { type: 'spring', stiffness: 260, damping: 28 },
  /** Dial follow. */
  dial: { type: 'spring', stiffness: 300, damping: 30, mass: 0.8 },
  /** Boot extrusion, scene packets. */
  heavy: { type: 'spring', stiffness: 140, damping: 22, mass: 1.4 },
} as const

export const ease = {
  /** Glow and colour. */
  light: 'cubic-bezier(.2,.8,.2,1)',
  /** Glow drain. */
  powerDown: 'cubic-bezier(.6,0,.9,.4)',
} as const

export type SpringName = keyof typeof springs

/** The same curves as cubic-bezier arrays, for Motion's JS `animate` / `transition.ease`. */
export const easeCurve = {
  light: [0.2, 0.8, 0.2, 1],
  powerDown: [0.6, 0, 0.9, 0.4],
} as const satisfies Record<keyof typeof ease, readonly [number, number, number, number]>
