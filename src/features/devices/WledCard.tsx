/* WLED strip card (PLAN Task 10, DESIGN §4.6, §4.9). */
import { Lightbulb, Palette, Sparkles, Sun, Waves, Wind, Zap } from 'lucide-react'
import { useId, useRef, type KeyboardEvent } from 'react'
import { colorName } from '../../light/colorName'
import { LedStrip } from '../../light/LedStrip'
import { useRoomCommand, useRoomState } from '../../room/useRoomState'
import type { WledEffect } from '../../room/types'
import { PRESETS } from '../../theme/moods'
import { useTheme } from '../../theme/ThemeContext'
import { cx } from '../../ui/cx'
import { Segmented, type SegmentOption } from '../../ui/Segmented'
import { Slider } from '../../ui/Slider'
import { Toggle } from '../../ui/Toggle'
import { DeviceCard, type CardVariant } from './DeviceCard'

export const EFFECT_LABEL: Record<WledEffect, string> = {
  solid: 'Solid',
  aurora: 'Aurora',
  breathe: 'Breathe',
  chase: 'Chase',
}

const EFFECTS: readonly SegmentOption<WledEffect>[] = [
  { value: 'solid', label: 'Solid', icon: Sun },
  { value: 'aurora', label: 'Aurora', icon: Waves },
  { value: 'breathe', label: 'Breathe', icon: Wind },
  { value: 'chase', label: 'Chase', icon: Zap },
]

export function WledCard({ variant }: { variant: CardVariant }) {
  const wled = useRoomState((s) => s.wled)
  const send = useRoomCommand()
  const effect = EFFECT_LABEL[wled.effect]

  return (
    <DeviceCard
      id="wled"
      icon={Lightbulb}
      title="WLED Strip"
      subtitle={wled.on ? `${effect} · ${wled.brightness}%` : 'Off'}
      active={wled.on}
      variant={variant}
      action={
        <Toggle
          label="WLED Strip power"
          hideLabel
          checked={wled.on}
          onChange={(on) => send({ type: 'wled/setPower', on })}
        />
      }
    >
      <Segmented
        label="Effect"
        layout="grid-2x2"
        layoutId={`wled-effect-${variant}`}
        value={wled.effect}
        options={EFFECTS}
        onChange={(e) => send({ type: 'wled/setEffect', effect: e })}
      />
      <div className="neu-inset rounded-[var(--radius-inner)] px-3 py-1.5">
        <LedStrip />
        <span className="sr-only">
          {wled.on ? `${effect}, ${colorName(wled.color)}, ${wled.brightness}%` : 'Strip off'}
        </span>
      </div>
      {variant === 'expanded' && <WledExtras />}
    </DeviceCard>
  )
}

function WledExtras() {
  const wled = useRoomState((s) => s.wled)
  const send = useRoomCommand()
  const { mood } = useTheme()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const labelId = useId()
  const current = PRESETS.findIndex((p) => p.primary === wled.color)

  const onKeyDown = (e: KeyboardEvent) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (Math.max(current, 0) + step + PRESETS.length) % PRESETS.length
    send({ type: 'wled/setColor', color: PRESETS[next].primary })
    refs.current[next]?.focus()
  }

  return (
    <>
      <div className="grid gap-2">
        <span id={labelId} className="text-[13px] leading-5 font-medium text-2">
          Strip colour
        </span>
        <div
          role="radiogroup"
          aria-labelledby={labelId}
          onKeyDown={onKeyDown}
          className="flex flex-wrap items-center gap-2"
        >
          {PRESETS.map((p, i) => {
            const checked = i === current
            return (
              <button
                key={p.id}
                ref={(el) => {
                  refs.current[i] = el
                }}
                type="button"
                role="radio"
                aria-checked={checked}
                aria-label={p.name}
                tabIndex={checked || (current < 0 && i === 0) ? 0 : -1}
                onClick={() => send({ type: 'wled/setColor', color: p.primary })}
                className="swatch grid size-11 cursor-pointer touch-manipulation place-items-center rounded-full"
              >
                <span
                  className={cx('swatch-dot block size-7 rounded-full', checked && 'swatch-dot--on')}
                  style={{ background: p.primary }}
                />
              </button>
            )
          })}
        </div>
        <button
          type="button"
          disabled={wled.color === mood.primary}
          onClick={() => send({ type: 'wled/setColor', color: mood.primary })}
          className="neu neu-face neu-raised-sm neu-press inline-flex min-h-11 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-full px-4 text-[13px] leading-5 font-semibold text-1 disabled:cursor-default disabled:opacity-45"
        >
          <Palette size={16} strokeWidth={2} aria-hidden="true" />
          Use mood colour
        </button>
      </div>
      <Slider
        label="Effect speed"
        icon={Sparkles}
        value={wled.speed}
        onChange={(v) => send({ type: 'wled/setSpeed', value: v })}
      />
    </>
  )
}
