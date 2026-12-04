/* The app's single polite live region (DESIGN §8). Announcements are debounced 500ms; the last one wins. */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

type Announce = (message: string) => void

const AnnounceContext = createContext<Announce | null>(null)

const DEBOUNCE_MS = 500

export function LiveAnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const announce = useCallback<Announce>((next) => {
    if (timer.current) clearTimeout(timer.current)
    setMessage('') // clearing first lets the same text be announced twice in a row
    timer.current = setTimeout(() => setMessage(next), DEBOUNCE_MS)
  }, [])

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  return (
    <AnnounceContext.Provider value={announce}>
      {children}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {message}
      </div>
    </AnnounceContext.Provider>
  )
}

export function useAnnounce(): Announce {
  const announce = useContext(AnnounceContext)
  if (!announce) throw new Error('useAnnounce() must be used inside <LiveAnnouncerProvider>')
  return announce
}
