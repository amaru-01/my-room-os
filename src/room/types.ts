/* Room model (PLAN Task 4). Pure data: no React, no I/O. */
import type { Hex } from '../theme/color'

/** Integer 0–100. */
export type Pct = number

export type WledEffect = 'solid' | 'aurora' | 'breathe' | 'chase'
export type PrinterId = 'p1' | 'p2'
export type PrinterStatus = 'off' | 'idle' | 'printing' | 'paused' | 'tripped'
export type SceneId = 'focus' | 'chill' | 'night' | 'all-off'
export type DeviceKey = 'wled' | 'desk' | 'printers' | 'audio'
export type SliderMode = 'volume' | 'speed'
export type ChangeSource = 'user' | 'scene' | 'device'

export interface Printer {
  id: PrinterId
  name: string
  status: PrinterStatus
  /** Integer ≥ 0. */
  watts: number
  progress: Pct | null
  /** Last 60 wattage readings, oldest first. */
  history: number[]
}

export interface RoomState {
  wled: { on: boolean; brightness: Pct; effect: WledEffect; color: Hex; speed: Pct }
  desk: { on: boolean; bias: Pct }
  printers: { units: [Printer, Printer]; cutoff: { armed: boolean; limitW: number } }
  audio: { on: boolean; volume: Pct; sliderMode: SliderMode; lightSync: boolean; nightMode: boolean }
  activeScene: SceneId | null
  /** Drives "external jump" visuals. */
  lastChange: { source: ChangeSource; at: number }
}

export type RoomCommand =
  | { type: 'wled/setPower'; on: boolean }
  | { type: 'wled/setBrightness'; value: Pct }
  | { type: 'wled/nudgeBrightness'; delta: number }
  | { type: 'wled/setEffect'; effect: WledEffect }
  | { type: 'wled/setColor'; color: Hex }
  | { type: 'wled/setSpeed'; value: Pct }
  | { type: 'desk/setPower'; on: boolean }
  | { type: 'desk/setBias'; value: Pct }
  | { type: 'printer/setPower'; id: PrinterId; on: boolean }
  | { type: 'printer/setCutoff'; armed: boolean }
  | { type: 'printer/telemetry'; id: PrinterId; watts: number; status?: PrinterStatus; progress?: Pct | null }
  | { type: 'audio/setPower'; on: boolean }
  | { type: 'audio/setVolume'; value: Pct }
  | { type: 'audio/setSliderMode'; mode: SliderMode }
  | { type: 'audio/setLightSync'; on: boolean }
  | { type: 'audio/setNightMode'; on: boolean }
  | { type: 'scene/apply'; id: SceneId }

export interface Scene {
  label: string
  /** lucide-react icon name. */
  icon: string
  description: string
  commands: RoomCommand[]
}
