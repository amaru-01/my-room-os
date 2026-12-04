import { describe, expect, test } from 'vitest'
import { initialState } from './initialState'
import { applyCommand } from './reducer'
import type { RoomCommand, RoomState } from './types'

const run = (s: RoomState, ...cmds: RoomCommand[]) => cmds.reduce((acc, c) => applyCommand(acc, c, 1000), s)
const p = (s: RoomState, i: 0 | 1) => s.printers.units[i]

describe('initial state', () => {
  test('matches the plan', () => {
    const s = initialState()
    expect(s.wled).toEqual({ on: true, brightness: 72, effect: 'aurora', color: '#8c6bf9', speed: 50 })
    expect(s.desk).toEqual({ on: true, bias: 70 })
    expect(p(s, 0)).toMatchObject({ id: 'p1', status: 'printing', progress: 38, watts: 142 })
    expect(p(s, 1)).toMatchObject({ id: 'p2', status: 'idle', progress: null, watts: 6 })
    expect(s.printers.cutoff).toEqual({ armed: true, limitW: 300 })
    expect(s.audio).toMatchObject({ on: true, volume: 60 })
    expect(s.activeScene).toBeNull()
  })

  test('returns a fresh object each call', () => {
    expect(initialState()).not.toBe(initialState())
  })
})

describe('wled', () => {
  test('brightness clamps/rounds', () => {
    const s = initialState()
    expect(run(s, { type: 'wled/setBrightness', value: 140 }).wled.brightness).toBe(100)
    expect(run(s, { type: 'wled/setBrightness', value: -3 }).wled.brightness).toBe(0)
    expect(run(s, { type: 'wled/setBrightness', value: 41.6 }).wled.brightness).toBe(42)
  })

  test('non-finite values are ignored', () => {
    const s = initialState()
    expect(applyCommand(s, { type: 'wled/setBrightness', value: Number.NaN })).toBe(s)
    expect(applyCommand(s, { type: 'audio/setVolume', value: Infinity })).toBe(s)
    expect(applyCommand(s, { type: 'printer/telemetry', id: 'p1', watts: Number.NaN })).toBe(s)
  })

  test('brightness 0 turns strip off; >0 turns on', () => {
    const off = run(initialState(), { type: 'wled/setBrightness', value: 0 })
    expect(off.wled.on).toBe(false)
    const on = run(off, { type: 'wled/setBrightness', value: 10 })
    expect(on.wled).toMatchObject({ on: true, brightness: 10 })
  })

  test('nudge clamps at both ends and follows the same power rule', () => {
    const s = initialState()
    expect(run(s, { type: 'wled/nudgeBrightness', delta: 50 }).wled.brightness).toBe(100)
    const off = run(s, { type: 'wled/nudgeBrightness', delta: -500 })
    expect(off.wled).toMatchObject({ on: false, brightness: 0 })
  })

  test('powering on at brightness 0 restores a visible level', () => {
    const off = run(initialState(), { type: 'wled/setBrightness', value: 0 })
    const on = run(off, { type: 'wled/setPower', on: true })
    expect(on.wled.on).toBe(true)
    expect(on.wled.brightness).toBeGreaterThan(0)
  })

  test('colour is normalised; invalid colour is ignored', () => {
    const s = initialState()
    expect(run(s, { type: 'wled/setColor', color: '#F0A' }).wled.color).toBe('#ff00aa')
    expect(applyCommand(s, { type: 'wled/setColor', color: '#nothex' })).toBe(s)
  })
})

describe('identity', () => {
  test('no-op returns same reference', () => {
    const s = initialState()
    expect(applyCommand(s, { type: 'wled/setBrightness', value: 72 })).toBe(s)
    expect(applyCommand(s, { type: 'wled/setPower', on: true })).toBe(s)
    expect(applyCommand(s, { type: 'desk/setBias', value: 70.2 })).toBe(s)
    expect(applyCommand(s, { type: 'printer/setCutoff', armed: true })).toBe(s)
    expect(applyCommand(s, { type: 'printer/setPower', id: 'p2', on: true })).toBe(s)
  })

  test('a change leaves untouched slices shared', () => {
    const s = initialState()
    const n = applyCommand(s, { type: 'desk/setBias', value: 20 })
    expect(n.wled).toBe(s.wled)
    expect(n.printers).toBe(s.printers)
    expect(n.audio).toBe(s.audio)
  })

  test('user command records source and time', () => {
    const n = applyCommand(initialState(), { type: 'desk/setPower', on: false }, 4242)
    expect(n.lastChange).toEqual({ source: 'user', at: 4242 })
  })
})

describe('printers', () => {
  test('telemetry appends history, capped at 60', () => {
    let s = initialState()
    for (let i = 0; i < 75; i++) s = applyCommand(s, { type: 'printer/telemetry', id: 'p2', watts: i }, i)
    expect(p(s, 1).history).toHaveLength(60)
    expect(p(s, 1).history.at(-1)).toBe(74)
    expect(p(s, 1).history[0]).toBe(15)
    expect(p(s, 1).watts).toBe(74)
    expect(s.lastChange.source).toBe('device')
  })

  test('telemetry rounds watts and never goes negative', () => {
    const s = run(initialState(), { type: 'printer/telemetry', id: 'p1', watts: -5 })
    expect(p(s, 0).watts).toBe(0)
    expect(p(run(s, { type: 'printer/telemetry', id: 'p1', watts: 150.6 }), 0).watts).toBe(151)
  })

  test('telemetry updates status and progress when given', () => {
    const s = run(initialState(), { type: 'printer/telemetry', id: 'p1', watts: 0, status: 'idle', progress: null })
    expect(p(s, 0)).toMatchObject({ status: 'idle', progress: null })
  })

  test('armed cutoff trips printer over limit', () => {
    const s = run(initialState(), { type: 'printer/telemetry', id: 'p2', watts: 310 })
    expect(p(s, 1)).toMatchObject({ status: 'tripped', watts: 0 })
    expect(p(s, 0).status).toBe('printing')
  })

  test('at the limit does not trip; disarmed never trips', () => {
    const at = run(initialState(), { type: 'printer/telemetry', id: 'p2', watts: 300 })
    expect(p(at, 1).status).toBe('idle')
    const disarmed = run(initialState(), { type: 'printer/setCutoff', armed: false }, { type: 'printer/telemetry', id: 'p2', watts: 400 })
    expect(p(disarmed, 1)).toMatchObject({ status: 'idle', watts: 400 })
  })

  test('arming while over limit trips immediately', () => {
    const over = run(
      initialState(),
      { type: 'printer/setCutoff', armed: false },
      { type: 'printer/telemetry', id: 'p1', watts: 350 },
    )
    expect(p(over, 0).status).toBe('printing')
    const armed = run(over, { type: 'printer/setCutoff', armed: true })
    expect(p(armed, 0)).toMatchObject({ status: 'tripped', watts: 0 })
  })

  test('disarming does not restore a tripped printer', () => {
    const tripped = run(initialState(), { type: 'printer/telemetry', id: 'p2', watts: 310 })
    const disarmed = run(tripped, { type: 'printer/setCutoff', armed: false })
    expect(p(disarmed, 1)).toMatchObject({ status: 'tripped', watts: 0 })
  })

  test('telemetry cannot revive a tripped printer', () => {
    const tripped = run(initialState(), { type: 'printer/telemetry', id: 'p2', watts: 310 })
    const later = run(tripped, { type: 'printer/telemetry', id: 'p2', watts: 50, status: 'printing' })
    expect(p(later, 1)).toMatchObject({ status: 'tripped', watts: 0 })
  })

  test('power off zeroes the printer; power on resets a trip to idle', () => {
    const off = run(initialState(), { type: 'printer/setPower', id: 'p1', on: false })
    expect(p(off, 0)).toMatchObject({ status: 'off', watts: 0, progress: null })
    const tripped = run(initialState(), { type: 'printer/telemetry', id: 'p2', watts: 310 })
    expect(p(run(tripped, { type: 'printer/setPower', id: 'p2', on: true }), 1).status).toBe('idle')
  })
})

describe('commands', () => {
  test('last intent wins across rapid commands', () => {
    const s = run(
      initialState(),
      { type: 'wled/setBrightness', value: 10 },
      { type: 'wled/setBrightness', value: 90 },
      { type: 'wled/setPower', on: false },
      { type: 'wled/setPower', on: true },
      { type: 'audio/setVolume', value: 5 },
      { type: 'audio/setVolume', value: 33 },
    )
    expect(s.wled).toMatchObject({ on: true, brightness: 90 })
    expect(s.audio.volume).toBe(33)
  })

  test('scene sets activeScene and lastChange.source="scene"; manual command clears activeScene', () => {
    const scened = applyCommand(initialState(), { type: 'scene/apply', id: 'night' }, 77)
    expect(scened.activeScene).toBe('night')
    expect(scened.lastChange).toEqual({ source: 'scene', at: 77 })
    expect(scened.wled).toMatchObject({ on: true, brightness: 8, effect: 'breathe' })
    expect(scened.desk.on).toBe(false)
    expect(scened.audio).toMatchObject({ nightMode: true, volume: 15 })

    const manual = applyCommand(scened, { type: 'desk/setBias', value: 12 }, 78)
    expect(manual.activeScene).toBeNull()
    expect(manual.lastChange.source).toBe('user')
  })

  test('device telemetry keeps the active scene', () => {
    const scened = run(initialState(), { type: 'scene/apply', id: 'focus' })
    expect(run(scened, { type: 'printer/telemetry', id: 'p1', watts: 150 }).activeScene).toBe('focus')
  })

  test('re-applying the active scene with nothing to change is a no-op', () => {
    const scened = run(initialState(), { type: 'scene/apply', id: 'chill' })
    expect(applyCommand(scened, { type: 'scene/apply', id: 'chill' })).toBe(scened)
  })

  test('audio and desk setters', () => {
    const s = run(
      initialState(),
      { type: 'audio/setSliderMode', mode: 'speed' },
      { type: 'audio/setLightSync', on: true },
      { type: 'audio/setPower', on: false },
      { type: 'desk/setBias', value: 101 },
      { type: 'wled/setSpeed', value: 12.4 },
      { type: 'wled/setEffect', effect: 'chase' },
    )
    expect(s.audio).toMatchObject({ sliderMode: 'speed', lightSync: true, on: false })
    expect(s.desk.bias).toBe(100)
    expect(s.wled).toMatchObject({ speed: 12, effect: 'chase' })
  })
})
