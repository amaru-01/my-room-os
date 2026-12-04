// Runs Vitest with an upper-case Windows drive letter in the working directory.
// VS Code terminals often start in `e:\...`; Vitest then loads two copies of
// itself (`e:` and `E:` module URLs) and fails with "failed to find the current
// suite". Normalising the cwd before spawning avoids the duplicate.
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase())
const require = createRequire(path.join(cwd, 'package.json'))
const pkgDir = path.dirname(require.resolve('vitest/package.json'))
const bin = path.join(pkgDir, 'vitest.mjs')

const result = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
})
process.exit(result.status ?? 1)
