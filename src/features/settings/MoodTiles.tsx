/* Mood presets (PLAN Task 12, DESIGN §6.3 C2 mood ripple, C13 mini arc preview). */
import { useId, useRef, type KeyboardEvent } from 'react'
import { circularReveal } from '../../motion/circularReveal'
import { useMotionLevel, type MotionLevel } from '../../motion/useMotionLevel'
import { PRESETS, type Mood } from '../../theme/moods'
import { useTheme } from '../../theme/ThemeContext'
import { cx } from '../../ui/cx'

const centreOf = (el: Element) => {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

export function MoodTiles({ labelledBy }: { labelledBy: string }) {
  const { mood, setMood } = useTheme()
  const level = useMotionLevel()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const current = PRESETS.findIndex((p) => p.id === mood.id)

  const pick = (p: Mood, el: Element) => {
    if (p.id === mood.id) return
    void circularReveal(() => setMood(p), centreOf(el), { level, durationMs: 600 })
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (Math.max(current, 0) + step + PRESETS.length) % PRESETS.length
    const el = refs.current[next]
    if (!el) return
    el.focus()
    pick(PRESETS[next], el)
  }

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      onKeyDown={onKeyDown}
      className="grid grid-cols-2 gap-3 sm:grid-cols-3"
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
            tabIndex={checked || (current < 0 && i === 0) ? 0 : -1}
            onClick={(e) => pick(p, e.currentTarget)}
            data-on={checked ? '' : undefined}
            className={cx(
              'mood-tile grid cursor-pointer touch-manipulation justify-items-center gap-2 rounded-[var(--radius-inner)] px-3 pt-3 pb-3.5',
              checked ? 'neu-inset' : 'neu neu-face neu-raised-sm neu-press',
            )}
          >
            <MoodArc mood={p} level={level} />
            <span className="text-center text-[13px] leading-5 font-semibold text-1">{p.name}</span>
          </button>
        )
      })}
    </div>
  )
}

/** 270° arc in the mood's two colours; sweeps in once on Full (C13). */
function MoodArc({ mood, level }: { mood: Mood; level: MotionLevel }) {
  // useId has characters that break url(#…); keep a safe id.
  const id = `mood-arc-${useId().replace(/[^\w-]/g, '')}`
  // Opening at the bottom, like the dial: from 135° clockwise to 45°.
  const d = 'M 9.86 34.14 A 17 17 0 1 1 34.14 34.14'
  return (
    <svg className="mood-arc" data-motion={level} viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={mood.secondary ?? mood.primary} />
          <stop offset="1" stopColor={mood.primary} />
        </linearGradient>
      </defs>
      <path className="mood-arc-track" d={d} pathLength={1} />
      <path className="mood-arc-fill" d={d} pathLength={1} stroke={`url(#${id})`} />
    </svg>
  )
}
