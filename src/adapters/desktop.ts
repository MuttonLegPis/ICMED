// The only source file that may import from the Tauri packages.
import { invoke } from '@tauri-apps/api/core'

export function getSession(): Promise<{ kind: string }> {
  return invoke('get_session')
}
