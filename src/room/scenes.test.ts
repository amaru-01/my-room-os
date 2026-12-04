import { expect, test } from 'vitest'
import { initialState } from './initialState'
import { applyCommand } from './reducer'
import { SCENES, sceneTargets } from './scenes'
import type { SceneId } from './types'

const ids = Object.keys(SCENES) as SceneId[]

test('the four scenes exist with label, icon and description', () => {
  expect(ids).toEqual(['focus', 'chill', 'night', 'all-off'])
  for (const id of ids) {
    expect(SCENES[id].label).not.toBe('')
    expect(SCENES[id].icon).not.toBe('')
    expect(SCENES[id].description).not.toBe('')
  }
})

test('focus', () => {
  const s = applyCommand(initialState(), { type: 'scene/apply', id: 'focus' })
  expect(s.wled).toMatchObject({ on: true, brightness: 80, effect: 'solid' })
  expect(s.desk).toEqual({ on: true, bias: 60 })
  expect(s.audio.volume).toBe(25)
})

test('chill', () => {
  const s = applyCommand(initialState(), { type: 'scene/apply', id: 'chill' })
  expect(s.wled).toMatchObject({ on: true, brightness: 45, effect: 'aurora' })
  expect(s.desk.bias).toBe(30)
  expect(s.audio).toMatchObject({ on: true, volume: 40, lightSync: true })
})

test('all-off never touches printers', () => {
  const before = initialState()
  const s = applyCommand(before, { type: 'scene/apply', id: 'all-off' })
  expect(s.wled.on).toBe(false)
  expect(s.desk.on).toBe(false)
  expect(s.audio.on).toBe(false)
  expect(s.printers).toBe(before.printers)
})

test('no scene contains a printer command', () => {
  for (const id of ids) {
    expect(SCENES[id].commands.some((c) => c.type.startsWith('printer/'))).toBe(false)
    expect(sceneTargets(id)).not.toContain('printers')
  }
})

test('sceneTargets(night) = [wled, desk, audio]', () => {
  expect(sceneTargets('night')).toEqual(['wled', 'desk', 'audio'])
  expect(sceneTargets('all-off')).toEqual(['wled', 'desk', 'audio'])
})
