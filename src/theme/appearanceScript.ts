/* Vite plugin: bundles prepaint.entry.ts with esbuild and inlines it in place of
   the <!--appearance-script--> marker in index.html (DESIGN §2.5). Node-only:
   type-checked by tsconfig.node.json, excluded from the app build. */
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import type { Plugin } from 'vite'

const MARKER = '<!--appearance-script-->'

export function appearanceScript(): Plugin {
  const entry = fileURLToPath(new URL('./prepaint.entry.ts', import.meta.url))
  return {
    name: 'amaru:appearance-script',
    async transformIndexHtml(html) {
      if (!html.includes(MARKER)) throw new Error(`index.html is missing ${MARKER}`)
      const result = await build({
        entryPoints: [entry],
        bundle: true,
        minify: true,
        format: 'iife',
        target: 'es2020',
        write: false,
        logLevel: 'silent',
      })
      const code = result.outputFiles[0].text.trim()
      return html.replace(MARKER, () => `<script>${code}</script>`)
    },
  }
}
