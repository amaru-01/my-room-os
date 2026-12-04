import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Vitest globals are off, so Testing Library cannot register its own auto-cleanup.
afterEach(() => cleanup())

// jsdom never upgrades NumberFlow's custom element, so its update path (`el.willUpdate`) throws on re-render.
// Stub it with the same tag and plain text; the real component is exercised in the browser.
vi.mock('@number-flow/react', async () => {
  const { createElement } = await import('react')
  return {
    default: ({ value, suffix = '' }: { value: number; suffix?: string }) =>
      createElement('number-flow-react', null, `${value}${suffix}`),
  }
})

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }),
})

Element.prototype.setPointerCapture = vi.fn()
Element.prototype.releasePointerCapture = vi.fn()
Element.prototype.hasPointerCapture = vi.fn(() => false)

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
}
Object.assign(globalThis, {
  IntersectionObserver: NoopObserver,
  ResizeObserver: NoopObserver,
})

// No-op 2D context: every method is a stub, every property is writable. Gradient factories return a stub gradient.
const gradient = { addColorStop: () => undefined }
const ctx2d = new Proxy(
  {},
  {
    get: (target: Record<string | symbol, unknown>, key) =>
      key in target
        ? target[key]
        : typeof key === 'string' && /^create\w*Gradient$/.test(key)
          ? () => gradient
          : () => undefined,
    set: (target: Record<string | symbol, unknown>, key, value) => {
      target[key] = value
      return true
    },
  },
)
HTMLCanvasElement.prototype.getContext = vi.fn(() => ctx2d) as unknown as HTMLCanvasElement['getContext']

Object.defineProperty(document, 'startViewTransition', {
  writable: true,
  configurable: true,
  value: undefined,
})
