/* Inlined into index.html <head> by the appearanceScript() Vite plugin.
   Applies data-scheme + accent variables before first paint, so there is no
   flash of the wrong scheme or accent. Same source as ThemeContext uses. */
import { applyAppearance, loadAppearance, PREFERS_LIGHT_QUERY, resolveScheme } from './storage'

try {
  const a = loadAppearance()
  const mql = typeof window.matchMedia === 'function' ? window.matchMedia(PREFERS_LIGHT_QUERY) : { matches: false }
  applyAppearance(document.documentElement, a, resolveScheme(a.scheme, mql))
} catch {
  /* never block page load; CSS defaults (dark, Obsidian Violet) remain */
}
