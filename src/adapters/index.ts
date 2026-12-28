import type { DataAdapter } from './DataAdapter'
import { DesktopSqliteAdapter } from './desktop'

export async function createAdapter(): Promise<DataAdapter> {
  if ('__TAURI_INTERNALS__' in window) return new DesktopSqliteAdapter()
  // Inside the DEV branch so the memory adapter is dropped from production bundles.
  if (import.meta.env.DEV) {
    const { MemoryAdapter } = await import('./memory')
    // A reload forgets memory, so ?locked is the only way to see Login in the browser preview.
    return new MemoryAdapter({ setupComplete: new URLSearchParams(window.location.search).has('locked') })
  }
  throw new Error('icmed needs the Tauri runtime')
}
