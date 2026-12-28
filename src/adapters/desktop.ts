// The only source file that may import from the Tauri packages.
import { invoke } from '@tauri-apps/api/core'
import type { SessionState } from '../types/session'
import { AdapterError, type DataAdapter } from './DataAdapter'

export function getSession(): Promise<SessionState> {
  return invoke('get_session')
}

// Their Rust commands arrive with plan 01-08.
const notYet = () => Promise.reject(new AdapterError('internal'))

export class DesktopSqliteAdapter implements DataAdapter {
  getSession = getSession
  onSessionChanged = async () => () => {}
  beginSetup = notYet
  finishSetup = notYet
  loginWithPassword = notYet
  loginWithRecoveryCode = notYet
  resetPc = notYet
  closeApp = notYet
}
