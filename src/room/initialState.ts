/* Simulated room at first load (PLAN Task 4). */
import type { Printer, RoomState } from './types'

/** Deterministic wattage history so sparklines have a shape on first paint. */
function seedHistory(base: number, swing: number): number[] {
  return Array.from({ length: 30 }, (_, i) => Math.max(0, Math.round(base + swing * Math.sin(i / 3))))
}

export function initialState(now = 0): RoomState {
  const p1: Printer = { id: 'p1', name: 'Printer 1', status: 'printing', watts: 142, progress: 38, history: seedHistory(142, 18) }
  const p2: Printer = { id: 'p2', name: 'Printer 2', status: 'idle', watts: 6, progress: null, history: seedHistory(6, 1) }
  return {
    wled: { on: true, brightness: 72, effect: 'aurora', color: '#8c6bf9', speed: 50 },
    desk: { on: true, bias: 70 },
    printers: { units: [p1, p2], cutoff: { armed: true, limitW: 300 } },
    audio: { on: true, volume: 60, sliderMode: 'volume', lightSync: false, nightMode: false },
    activeScene: null,
    lastChange: { source: 'device', at: now },
  }
}
