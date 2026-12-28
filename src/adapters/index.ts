import type { DataAdapter } from './DataAdapter'
import { DesktopSqliteAdapter } from './desktop'

export async function createAdapter(): Promise<DataAdapter> {
  if ('__TAURI_INTERNALS__' in window) return new DesktopSqliteAdapter()
  // Inside the DEV branch so the memory adapter is dropped from production bundles.
  if (import.meta.env.DEV) {
    const { MemoryAdapter } = await import('./memory')
    return new MemoryAdapter()
  }
  throw new Error('icmed needs the Tauri runtime')
}
