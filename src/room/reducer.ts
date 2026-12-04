/* Pure room reducer (PLAN Task 4).
   - Every value is clamped/rounded; non-finite input is ignored.
   - A command that changes nothing returns the same state reference.
   - Untouched slices keep their references, so selectors stay stable. */
import { parseHex } from '../theme/color'
import { SCENES } from './scenes'
import type { ChangeSource, Pct, Printer, PrinterId, RoomCommand, RoomState } from './types'

const HISTORY_LEN = 60
/** Level a strip powers on at when its stored brightness is 0. */
const WAKE_BRIGHTNESS = 50

const pct = (v: number): Pct | null => (Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : null)
const watts = (v: number): number | null => (Number.isFinite(v) ? Math.max(0, Math.round(v)) : null)

/** Shallow merge that keeps the original object when no field changes. */
function merge<T extends object>(obj: T, patch: Partial<T>): T {
  for (const k in patch) {
    if (!Object.is(obj[k], patch[k])) return { ...obj, ...patch }
  }
  return obj
}

function setPrinter(s: RoomState, id: PrinterId, f: (p: Printer) => Printer): RoomState {
  const [a, b] = s.printers.units
  const na = a.id === id ? f(a) : a
  const nb = b.id === id ? f(b) : b
  if (na === a && nb === b) return s
  return { ...s, printers: { ...s.printers, units: [na, nb] } }
}

const trip = (p: Printer): Printer => (p.status === 'tripped' ? p : { ...p, status: 'tripped', watts: 0 })

/** Trips every powered printer drawing more than the limit while the cutoff is armed. */
function enforceCutoff(s: RoomState): RoomState {
  const { armed, limitW } = s.printers.cutoff
  if (!armed) return s
  return s.printers.units.reduce(
    (acc, p) => (p.status !== 'tripped' && p.watts > limitW ? setPrinter(acc, p.id, trip) : acc),
    s,
  )
}

/** Applies a command to device state only (no activeScene / lastChange bookkeeping). */
function reduceDevices(s: RoomState, c: RoomCommand): RoomState {
  switch (c.type) {
    case 'wled/setPower': {
      const patch: Partial<RoomState['wled']> = { on: c.on }
      if (c.on && s.wled.brightness === 0) patch.brightness = WAKE_BRIGHTNESS
      return withSlice(s, 'wled', merge(s.wled, patch))
    }
    case 'wled/setBrightness':
    case 'wled/nudgeBrightness': {
      const v = pct(c.type === 'wled/setBrightness' ? c.value : s.wled.brightness + c.delta)
      return v === null ? s : withSlice(s, 'wled', merge(s.wled, { brightness: v, on: v > 0 }))
    }
    case 'wled/setEffect':
      return withSlice(s, 'wled', merge(s.wled, { effect: c.effect }))
    case 'wled/setColor': {
      const color = parseHex(c.color)
      return color ? withSlice(s, 'wled', merge(s.wled, { color })) : s
    }
    case 'wled/setSpeed': {
      const v = pct(c.value)
      return v === null ? s : withSlice(s, 'wled', merge(s.wled, { speed: v }))
    }
    case 'desk/setPower':
      return withSlice(s, 'desk', merge(s.desk, { on: c.on }))
    case 'desk/setBias': {
      const v = pct(c.value)
      return v === null ? s : withSlice(s, 'desk', merge(s.desk, { bias: v }))
    }
    case 'printer/setPower':
      return setPrinter(s, c.id, (p) => {
        if (!c.on) return merge(p, { status: 'off', watts: 0, progress: null })
        return p.status === 'off' || p.status === 'tripped' ? { ...p, status: 'idle' } : p
      })
    case 'printer/setCutoff': {
      const cutoff = merge(s.printers.cutoff, { armed: c.armed })
      const next = cutoff === s.printers.cutoff ? s : { ...s, printers: { ...s.printers, cutoff } }
      return enforceCutoff(next)
    }
    case 'printer/telemetry': {
      const w = watts(c.watts)
      if (w === null) return s
      const progress = c.progress === undefined || c.progress === null ? c.progress : pct(c.progress)
      const next = setPrinter(s, c.id, (p) => {
        if (p.status === 'tripped') return p // latched until the user powers it back on
        const history = [...p.history, w].slice(-HISTORY_LEN)
        return {
          ...p,
          watts: w,
          history,
          ...(c.status ? { status: c.status } : {}),
          ...(progress !== undefined ? { progress } : {}),
        }
      })
      return enforceCutoff(next)
    }
    case 'audio/setPower':
      return withSlice(s, 'audio', merge(s.audio, { on: c.on }))
    case 'audio/setVolume': {
      const v = pct(c.value)
      return v === null ? s : withSlice(s, 'audio', merge(s.audio, { volume: v }))
    }
    case 'audio/setSliderMode':
      return withSlice(s, 'audio', merge(s.audio, { sliderMode: c.mode }))
    case 'audio/setLightSync':
      return withSlice(s, 'audio', merge(s.audio, { lightSync: c.on }))
    case 'audio/setNightMode':
      return withSlice(s, 'audio', merge(s.audio, { nightMode: c.on }))
    case 'scene/apply':
      return SCENES[c.id].commands.reduce(reduceDevices, s)
  }
}

function withSlice<K extends 'wled' | 'desk' | 'audio'>(s: RoomState, key: K, slice: RoomState[K]): RoomState {
  return slice === s[key] ? s : { ...s, [key]: slice }
}

function sourceOf(c: RoomCommand): ChangeSource {
  if (c.type === 'scene/apply') return 'scene'
  if (c.type === 'printer/telemetry') return 'device'
  return 'user'
}

/** Applies one command. Returns `s` itself when nothing changes. */
export function applyCommand(s: RoomState, c: RoomCommand, now: number = Date.now()): RoomState {
  const devices = reduceDevices(s, c)
  const source = sourceOf(c)
  const activeScene = c.type === 'scene/apply' ? c.id : source === 'user' ? null : s.activeScene
  if (devices === s && activeScene === s.activeScene) return s
  return { ...devices, activeScene, lastChange: { source, at: now } }
}
