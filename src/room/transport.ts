/* The seam between UI and devices (PLAN Task 5, ROADMAP-RUST Milestone 4).
   Phase 1: createMockTransport(). Phase 2: createWsTransport(url), same interface. */
import type { RoomCommand, RoomState } from './types'

export type ConnectionStatus = 'connecting' | 'online' | 'offline'

export type LedSubscriber = (cb: (rgb: Uint8Array) => void) => () => void

export interface RoomTransport {
  /** Must return the same reference until the state changes (useSyncExternalStore contract). */
  getSnapshot(): RoomState
  subscribe(listener: () => void): () => void
  send(cmd: RoomCommand): void
  getStatus(): ConnectionStatus
  subscribeStatus(listener: () => void): () => void
  /** Phase 2 real WLED frames (RGB triplets). The mock omits it; UI falls back to renderEffect(). */
  subscribeLeds?: LedSubscriber
  dispose(): void
}
