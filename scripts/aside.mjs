// Keeps the development data folders out of the app smoke test's way, and brings them back.
import { existsSync, renameSync } from 'node:fs'
import { rm } from 'node:fs/promises'

// Each folder is noted in `moved` once it is out of the way, so a failure half way loses none.
export function moveAside(dirs, moved) {
  for (const dir of dirs) {
    const kept = existsSync(dir) ? `${dir}.smoke-backup-${Date.now()}` : undefined
    if (kept) renameSync(dir, kept)
    moved.push([dir, kept])
  }
}

// Removes what the run made in each of those folders, and moves the old one back.
export async function putBack(moved) {
  for (const [dir, kept] of moved) {
    try {
      // Windows can hold the database files for a moment after the processes end.
      await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
      if (kept) renameSync(kept, dir)
    } catch {
      console.error(kept ? `not put back: ${kept}` : `left behind: ${dir}`)
    }
  }
}
