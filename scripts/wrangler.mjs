import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const workerDir = fileURLToPath(new URL('../worker/', import.meta.url))
const wrangler = fileURLToPath(new URL('../worker/node_modules/wrangler/bin/wrangler.js', import.meta.url))

// Node with an argument array and no shell: Windows cannot start npx.cmd without one.
export function runWrangler(args, options) {
  return spawnSync(process.execPath, [wrangler, ...args], { cwd: workerDir, encoding: 'utf8', ...options })
}
