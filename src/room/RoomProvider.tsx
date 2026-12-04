/* Puts the one RoomTransport (constructed in main.tsx) in context. */
import { createContext, type ReactNode } from 'react'
import type { RoomTransport } from './transport'

export const RoomContext = createContext<RoomTransport | null>(null)

export function RoomProvider({ transport, children }: { transport: RoomTransport; children: ReactNode }) {
  return <RoomContext.Provider value={transport}>{children}</RoomContext.Provider>
}
