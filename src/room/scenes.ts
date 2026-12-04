/* Scene presets (PLAN Task 4). Scenes never touch printers. */
import type { DeviceKey, Scene, SceneId } from './types'

export const SCENES: Record<SceneId, Scene> = {
  focus: {
    label: 'Focus',
    icon: 'Crosshair',
    description: 'Bright, steady light for deep work.',
    commands: [
      { type: 'wled/setPower', on: true },
      { type: 'wled/setBrightness', value: 80 },
      { type: 'wled/setEffect', effect: 'solid' },
      { type: 'desk/setPower', on: true },
      { type: 'desk/setBias', value: 60 },
      { type: 'audio/setVolume', value: 25 },
    ],
  },
  chill: {
    label: 'Chill',
    icon: 'Sofa',
    description: 'Soft aurora with music driving the light.',
    commands: [
      { type: 'wled/setPower', on: true },
      { type: 'wled/setBrightness', value: 45 },
      { type: 'wled/setEffect', effect: 'aurora' },
      { type: 'desk/setBias', value: 30 },
      { type: 'audio/setPower', on: true },
      { type: 'audio/setVolume', value: 40 },
      { type: 'audio/setLightSync', on: true },
    ],
  },
  night: {
    label: 'Night',
    icon: 'Moon',
    description: 'A dim breathing glow and quiet audio.',
    commands: [
      { type: 'wled/setPower', on: true },
      { type: 'wled/setBrightness', value: 8 },
      { type: 'wled/setEffect', effect: 'breathe' },
      { type: 'desk/setPower', on: false },
      { type: 'audio/setNightMode', on: true },
      { type: 'audio/setVolume', value: 15 },
    ],
  },
  'all-off': {
    label: 'All off',
    icon: 'Power',
    description: 'Lights and audio off. Printers keep running.',
    commands: [
      { type: 'wled/setPower', on: false },
      { type: 'desk/setPower', on: false },
      { type: 'audio/setPower', on: false },
    ],
  },
}

const DEVICE_ORDER: readonly DeviceKey[] = ['wled', 'desk', 'printers', 'audio']
const PREFIX_TO_DEVICE: Record<string, DeviceKey> = { wled: 'wled', desk: 'desk', printer: 'printers', audio: 'audio' }

/** Devices a scene sends commands to, in card order (used for packet routing). */
export function sceneTargets(id: SceneId): DeviceKey[] {
  const hit = new Set(SCENES[id].commands.map((c) => PREFIX_TO_DEVICE[c.type.split('/')[0]]))
  return DEVICE_ORDER.filter((d) => hit.has(d))
}
