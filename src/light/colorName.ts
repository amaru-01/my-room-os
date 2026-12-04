/* Plain-language colour names for screen-reader summaries (DESIGN §8: "Aurora, violet, 72%"). */
import { hexToHsl, type Hex } from '../theme/color'

/** Upper hue bound (exclusive) → name. */
const HUES: readonly [number, string][] = [
  [15, 'red'],
  [40, 'orange'],
  [50, 'amber'],
  [65, 'yellow'],
  [90, 'lime'],
  [150, 'green'],
  [175, 'teal'],
  [195, 'cyan'],
  [215, 'sky blue'],
  [245, 'blue'],
  [275, 'violet'],
  [300, 'purple'],
  [335, 'pink'],
  [361, 'red'],
]

export function colorName(hex: Hex): string {
  const { h, s, l } = hexToHsl(hex)
  if (l >= 92) return 'white'
  if (l <= 8) return 'black'
  if (s < 15) return 'grey'
  return HUES.find(([max]) => h < max)?.[1] ?? 'red'
}
