/* Custom mood colour (PLAN Task 12, DESIGN §2.1, §6.3 C13): swatch, native picker, hex field, H/S/L, glow, secondary. */
import { Droplet, Palette, RotateCcw, Sun, SunMedium } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useMotionLevel } from '../../motion/useMotionLevel'
import { hexToHsl, hslToHex, parseHex, type Hex, type Hsl } from '../../theme/color'
import { DEFAULT_MOOD, type Mood } from '../../theme/moods'
import { useTheme } from '../../theme/ThemeContext'
import { cx } from '../../ui/cx'
import { Slider } from '../../ui/Slider'
import { Toggle } from '../../ui/Toggle'

/** Edits persist after this pause (PLAN Task 12). */
export const COMMIT_MS = 250
export const HEX_ERROR = 'Use a hex colour like #8C6BF9'

interface Draft {
  /** Source of truth for the primary; `hsl` drives the sliders so they do not drift through rounding. */
  primary: Hex
  hsl: Hsl
  /** 20–80, shown as a percentage; stored on the mood as 0.2–0.8. */
  glow: number
  secondary?: Hex
}

const fromMood = (m: Mood): Draft => ({
  primary: m.primary,
  hsl: hexToHsl(m.primary),
  glow: Math.round(Math.min(0.8, Math.max(0.2, m.glow)) * 100),
  secondary: m.secondary,
})

const toMood = (d: Draft): Mood => ({
  id: 'custom',
  name: 'Custom',
  primary: d.primary,
  ...(d.secondary ? { secondary: d.secondary } : {}),
  glow: d.glow / 100,
})

/** The derived secondary (primary hue −55°, DESIGN §2.1), used as the starting point when one is switched on. */
const derivedSecondary = ({ h, s, l }: Hsl): Hex => hslToHex({ h: h - 55, s, l })

export function CustomColor() {
  const { mood, setMood } = useTheme()
  const level = useMotionLevel()
  const [draft, setDraft] = useState(() => fromMood(mood))
  const [hexText, setHexText] = useState<string>(mood.primary)
  const [error, setError] = useState(false)
  const [shaking, setShaking] = useState(false)
  const hexId = useId()
  const errorId = useId()

  // The mood this panel last committed; any other mood (a preset, reset, another tab) re-seeds the draft.
  const committed = useRef<Mood | null>(null)
  useEffect(() => {
    if (mood === committed.current) return
    setDraft(fromMood(mood))
    setHexText(mood.primary)
    setError(false)
  }, [mood])

  const timer = useRef<number | undefined>(undefined)
  const pending = useRef<Mood | null>(null)
  const flush = useRef(() => {})
  flush.current = () => {
    window.clearTimeout(timer.current)
    if (!pending.current) return
    committed.current = pending.current
    setMood(pending.current)
    pending.current = null
  }
  useEffect(() => () => flush.current(), [])

  const edit = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch }
    setDraft(next)
    setHexText(next.primary)
    setError(false)
    pending.current = toMood(next)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => flush.current(), COMMIT_MS)
  }

  const setPrimary = (hex: Hex) => edit({ primary: hex, hsl: hexToHsl(hex) })
  const setHsl = (patch: Partial<Hsl>) => {
    const hsl = { ...draft.hsl, ...patch }
    edit({ hsl, primary: hslToHex(hsl) })
  }

  const onHexBlur = () => {
    const hex = parseHex(hexText)
    if (!hex) {
      setError(true)
      setShaking(level === 'full')
      return
    }
    if (hex === draft.primary) {
      setHexText(hex)
      setError(false)
      return
    }
    setPrimary(hex)
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <span
          className="custom-swatch neu-inset grid size-14 shrink-0 place-items-center rounded-full"
          data-motion={level}
          aria-hidden="true"
        >
          <span className="custom-swatch-fill block size-10 rounded-full" style={{ background: draft.primary }} />
        </span>

        <label className="neu neu-face neu-raised-sm neu-press relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-2 hover:text-1">
          <Palette size={18} strokeWidth={2} aria-hidden="true" />
          <span className="sr-only">Pick colour</span>
          <input
            type="color"
            value={draft.primary}
            onChange={(e) => {
              const hex = parseHex(e.currentTarget.value)
              if (hex) setPrimary(hex)
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>

        <div className="grid min-w-0 flex-1 gap-1">
          <label htmlFor={hexId} className="text-[13px] leading-5 font-medium text-2">
            Hex colour
          </label>
          <input
            id={hexId}
            type="text"
            inputMode="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={7}
            value={hexText}
            aria-invalid={error}
            aria-describedby={error ? errorId : undefined}
            onChange={(e) => setHexText(e.currentTarget.value)}
            onBlur={onHexBlur}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
            data-shake={shaking ? '' : undefined}
            onAnimationEnd={() => setShaking(false)}
            className={cx(
              'hex-field neu-inset h-11 w-full min-w-0 rounded-full px-4 text-[15px] leading-[22px] font-semibold text-1 uppercase tabular-nums',
              error && 'hex-field--error',
            )}
          />
        </div>
      </div>
      {error && (
        <p id={errorId} className="hex-error -mt-2 text-[13px] leading-5 font-medium">
          {HEX_ERROR}
        </p>
      )}

      <Slider
        label="Hue"
        icon={Palette}
        min={0}
        max={360}
        value={Math.round(draft.hsl.h)}
        format={(v) => `${v}°`}
        onChange={(h) => setHsl({ h })}
      />
      <Slider label="Saturation" icon={Droplet} value={Math.round(draft.hsl.s)} onChange={(s) => setHsl({ s })} />
      <Slider label="Lightness" icon={SunMedium} value={Math.round(draft.hsl.l)} onChange={(l) => setHsl({ l })} />
      <Slider label="Glow" icon={Sun} min={20} max={80} value={draft.glow} onChange={(glow) => edit({ glow })} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Toggle
          label="Secondary colour"
          checked={draft.secondary !== undefined}
          onChange={(on) => edit({ secondary: on ? derivedSecondary(draft.hsl) : undefined })}
        />
        {draft.secondary && (
          <label className="neu-inset relative grid size-11 cursor-pointer place-items-center rounded-full">
            <span className="block size-7 rounded-full" style={{ background: draft.secondary }} aria-hidden="true" />
            <span className="sr-only">Pick secondary colour</span>
            <input
              type="color"
              value={draft.secondary}
              onChange={(e) => {
                const hex = parseHex(e.currentTarget.value)
                if (hex) edit({ secondary: hex })
              }}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        )}
      </div>

      <button
        type="button"
        disabled={mood.id === DEFAULT_MOOD.id}
        onClick={() => {
          window.clearTimeout(timer.current)
          pending.current = null
          setMood(DEFAULT_MOOD)
        }}
        className="neu neu-face neu-raised-sm neu-press inline-flex min-h-11 cursor-pointer touch-manipulation items-center justify-center gap-2 justify-self-start rounded-full px-4 text-[13px] leading-5 font-semibold text-1 disabled:cursor-default disabled:opacity-45"
      >
        <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
        Reset to {DEFAULT_MOOD.name}
      </button>
    </div>
  )
}
