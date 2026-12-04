/* Simulated devices (PLAN Task 5). Commands apply synchronously; a timer emits printer telemetry. */
import { initialState } from './initialState'
import { applyCommand } from './reducer'
import type { ConnectionStatus, RoomTransport } from './transport'
import type { Printer, RoomCommand, RoomState } from './types'

export interface MockTransportOptions {
  /** Telemetry interval. Default 2000. */
  tickMs?: number
  /** [0, 1) source; inject for deterministic tests. Default Math.random. */
  random?: () => number
  initial?: RoomState
  /** Simulated handshake before status becomes 'online'. Default 300. */
  connectMs?: number
}

const PRINTING_W: [number, number] = [120, 260]
const IDLE_W: [number, number] = [4, 9]

/** Integer in [min, max] inclusive. */
const between = (r: number, [min, max]: [number, number]) => min + Math.floor(r * (max - min + 1))

function telemetryFor(p: Printer, random: () => number): RoomCommand {
  switch (p.status) {
    case 'printing': {
      const progress = (p.progress ?? 0) + 1
      return progress >= 100
        ? { type: 'printer/telemetry', id: p.id, watts: between(random(), IDLE_W), status: 'idle', progress: null }
        : { type: 'printer/telemetry', id: p.id, watts: between(random(), PRINTING_W), progress }
    }
    case 'idle':
    case 'paused':
      return { type: 'printer/telemetry', id: p.id, watts: between(random(), IDLE_W) }
    case 'off':
    case 'tripped':
      return { type: 'printer/telemetry', id: p.id, watts: 0 }
  }
}

export function createMockTransport(opts: MockTransportOptions = {}): RoomTransport {
  const { tickMs = 2000, random = Math.random, connectMs = 300 } = opts
  let state: RoomState = opts.initial ?? initialState(Date.now())
  let status: ConnectionStatus = 'connecting'
  const listeners = new Set<() => void>()
  const statusListeners = new Set<() => void>()

  const commit = (next: RoomState) => {
    if (next === state) return
    state = next
    for (const l of [...listeners]) l()
  }
  const setStatus = (next: ConnectionStatus) => {
    if (next === status) return
    status = next
    for (const l of [...statusListeners]) l()
  }

  const connectTimer = setTimeout(() => setStatus('online'), connectMs)
  const tickTimer = setInterval(() => {
    const now = Date.now()
    // Both printers in one batch, one notification.
    commit(state.printers.units.reduce((s, p) => applyCommand(s, telemetryFor(p, random), now), state))
  }, tickMs)

  return {
    getSnapshot: () => state,
    subscribe(l) {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    send: (cmd) => commit(applyCommand(state, cmd)),
    getStatus: () => status,
    subscribeStatus(l) {
      statusListeners.add(l)
      return () => statusListeners.delete(l)
    },
    dispose() {
      clearTimeout(connectTimer)
      clearInterval(tickTimer)
      setStatus('offline')
      listeners.clear()
      statusListeners.clear()
    },
  }
}
