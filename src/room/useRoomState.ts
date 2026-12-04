/* The only door from UI to device state (PLAN Global Constraints). */
import { useCallback, useContext, useSyncExternalStore } from 'react'
import { RoomContext } from './RoomProvider'
import type { ConnectionStatus, LedSubscriber, RoomTransport } from './transport'
import type { RoomCommand, RoomState } from './types'

function useTransport(): RoomTransport {
  const t = useContext(RoomContext)
  if (!t) throw new Error('Room hooks must be used inside <RoomProvider>')
  return t
}

/** Subscribes to one slice. `select` must return existing state (a slice or primitive), never a new object. */
export function useRoomState<T>(select: (s: RoomState) => T): T {
  const t = useTransport()
  const get = () => select(t.getSnapshot())
  return useSyncExternalStore(t.subscribe, get, get)
}

export function useRoomCommand(): (cmd: RoomCommand) => void {
  const t = useTransport()
  return useCallback((cmd: RoomCommand) => t.send(cmd), [t])
}

export function useConnection(): ConnectionStatus {
  const t = useTransport()
  return useSyncExternalStore(t.subscribeStatus, t.getStatus, t.getStatus)
}

/** Real LED frames when the transport streams them (Phase 2), else null. */
export function useLedFrames(): LedSubscriber | null {
  const t = useTransport()
  return t.subscribeLeds ?? null
}
