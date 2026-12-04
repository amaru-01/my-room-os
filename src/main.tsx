import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import './styles/index.css'
import App from './App'
import { createMockTransport } from './room/mockTransport'
import { RoomProvider } from './room/RoomProvider'
import { ThemeProvider } from './theme/ThemeContext'
import type { Mood } from './theme/moods'

// The only place a transport is constructed. Phase 2: createWsTransport(import.meta.env.VITE_ROOM_WS_URL).
const transport = createMockTransport()

/** With "link strip" on, the strip follows the mood colour. */
const pushMoodToStrip = (mood: Mood) => transport.send({ type: 'wled/setColor', color: mood.primary })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RoomProvider transport={transport}>
      <ThemeProvider onMoodApplied={pushMoodToStrip}>
        <App />
      </ThemeProvider>
    </RoomProvider>
  </StrictMode>,
)
