/* 3D printers card (PLAN Task 10, DESIGN §6.3 C11): telemetry rows, safety cutoff, trip choreography. */
import { Printer as PrinterIcon, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useMotionLevel } from '../../motion/useMotionLevel'
import type { Printer, PrinterStatus } from '../../room/types'
import { useRoomCommand, useRoomState } from '../../room/useRoomState'
import { cx } from '../../ui/cx'
import { useAnnounce } from '../../ui/LiveAnnouncer'
import { Num } from '../../ui/Num'
import { StatusBadge, type Tone } from '../../ui/StatusBadge'
import { Toggle } from '../../ui/Toggle'
import { DeviceCard, type CardVariant } from './DeviceCard'
import { Sparkline } from './Sparkline'

/** Shake: x ±4px three times (C11). */
export const TRIP_MS = 320
/** Danger ring: two pulses on Full, one on Calm. */
const RING_MS = 900

const TONE: Record<PrinterStatus, Tone> = {
  printing: 'live',
  idle: 'ok',
  paused: 'warn',
  tripped: 'fault',
  off: 'muted',
}

export function statusText(p: Printer): string {
  switch (p.status) {
    case 'printing':
      return p.progress === null ? 'Printing' : `Printing ${p.progress}%`
    case 'idle':
      return 'Idle'
    case 'paused':
      return 'Paused'
    case 'tripped':
      return 'Tripped'
    case 'off':
      return 'Off'
  }
}

export function PrintersCard({ variant }: { variant: CardVariant }) {
  const printers = useRoomState((s) => s.printers)
  const send = useRoomCommand()
  const announce = useAnnounce()
  const level = useMotionLevel()
  const [anim, setAnim] = useState<'trip' | undefined>()
  const [ring, setRing] = useState<'2' | '1' | undefined>()
  const prev = useRef(printers.units.map((u) => u.status))

  const [p1, p2] = printers.units
  const tripped = printers.units.filter((u) => u.status === 'tripped')
  const printing = printers.units.filter((u) => u.status === 'printing').length
  const totalW = p1.watts + p2.watts

  // Timers live in a ref: later telemetry ticks re-run the effect and must not cancel a running reset.
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Trip choreography: fires once per printer on the transition into `tripped`.
  useEffect(() => {
    const before = prev.current
    prev.current = printers.units.map((u) => u.status)
    const fresh = printers.units.filter((u, i) => u.status === 'tripped' && before[i] !== 'tripped')
    if (fresh.length === 0) return
    announce(`${fresh[0].name} tripped its safety cutoff.`)
    if (level === 'off') return
    timers.current.forEach(clearTimeout)
    timers.current = []
    if (level === 'full') {
      setAnim('trip')
      timers.current.push(window.setTimeout(() => setAnim(undefined), TRIP_MS))
    }
    setRing(level === 'full' ? '2' : '1')
    timers.current.push(window.setTimeout(() => setRing(undefined), RING_MS))
  }, [printers.units, level, announce])

  const subtitle =
    tripped.length > 0
      ? `${tripped[0].name} tripped`
      : printing > 0
        ? `${printing} printing · ${totalW} W`
        : `${totalW} W`

  return (
    <DeviceCard
      id="printers"
      icon={PrinterIcon}
      title="3D Printers"
      subtitle={subtitle}
      active={printers.units.some((u) => u.status !== 'off' && u.status !== 'tripped')}
      variant={variant}
      anim={anim}
    >
      {ring && <span className="trip-ring-el" data-pulses={ring} aria-hidden="true" />}
      <ul className="grid gap-2">
        {printers.units.map((p) => (
          <PrinterRow
            key={p.id}
            printer={p}
            limitW={printers.cutoff.limitW}
            expanded={variant === 'expanded'}
            onPower={(on) => send({ type: 'printer/setPower', id: p.id, on })}
          />
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" className="shrink-0 text-2" />
          <span className="text-[13px] leading-5 font-medium text-2">Trips at {printers.cutoff.limitW} W</span>
        </div>
        <Toggle
          label="Safety cutoff"
          checked={printers.cutoff.armed}
          onChange={(armed) => send({ type: 'printer/setCutoff', armed })}
        />
      </div>
    </DeviceCard>
  )
}

function PrinterRow({
  printer: p,
  limitW,
  expanded,
  onPower,
}: {
  printer: Printer
  limitW: number
  expanded: boolean
  onPower(on: boolean): void
}) {
  const level = useMotionLevel()
  const first = useRef(p.status)
  const flipped = p.status !== first.current && level === 'full'
  const max = Math.max(limitW / 2, ...p.history)
  const showProgress = expanded && p.progress !== null && (p.status === 'printing' || p.status === 'paused')

  return (
    <li className="neu-inset grid gap-1.5 rounded-[var(--radius-inner)] px-3.5 py-3" data-status={p.status}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[15px] leading-[22px] font-semibold text-1">{p.name}</span>
        <span className="text-[15px] leading-[22px] font-semibold text-1">
          <Num value={p.watts} suffix=" W" />
        </span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span key={p.status} className={cx('badge-flip inline-block', flipped && 'badge-flip--on')}>
          <StatusBadge tone={TONE[p.status]} pulse={p.status === 'printing'}>
            {statusText(p)}
          </StatusBadge>
        </span>
        <Sparkline values={p.history} max={max} className="max-w-[45%]" />
      </div>
      {showProgress && (
        <div
          className="progress neu-inset relative h-1.5 overflow-hidden rounded-full"
          role="progressbar"
          aria-label={`${p.name} progress`}
          aria-valuenow={p.progress ?? 0}
          aria-valuemin={0}
          aria-valuemax={100}
          data-shimmer={p.status === 'printing' && level === 'full' ? '' : undefined}
        >
          <span
            className="progress-fill absolute inset-0 rounded-full"
            style={{ clipPath: `inset(0 ${100 - (p.progress ?? 0)}% 0 0 round 9999px)` }}
          />
        </div>
      )}
      {expanded && (
        <Toggle label={`${p.name} power`} checked={p.status !== 'off' && p.status !== 'tripped'} onChange={onPower} />
      )}
    </li>
  )
}
