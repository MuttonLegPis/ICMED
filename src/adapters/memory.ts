// In-memory adapter for screen tests and the browser preview. Never part of a release build.
import type { ClinicId, SessionState } from '../types/session'
import { AdapterError, type DataAdapter } from './DataAdapter'

export interface MemoryData {
  clinicId: ClinicId
  password: string
  recoveryCode: string
  setupComplete: boolean
}

export type MemoryOptions = Partial<MemoryData> & {
  errors?: Partial<Record<keyof DataAdapter, AdapterError>>
}

// Same rule as Rust: any case, spaces and hyphens ignored, O is 0, I and L are 1.
const normalize = (code: string) => code.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')

export class MemoryAdapter implements DataAdapter {
  private data: MemoryData
  private errors: NonNullable<MemoryOptions['errors']>
  private session: SessionState
  private setupBegun = false
  private listeners = new Set<(s: SessionState) => void>()

  constructor({ errors = {}, ...saved }: MemoryOptions = {}) {
    this.data = {
      clinicId: 'vasna',
      password: 'preview-only',
      recoveryCode: 'ABCD-EFGH-JKMN-PQRS',
      setupComplete: false,
      ...saved,
    }
    this.errors = errors
    this.session = this.data.setupComplete
      ? { kind: 'locked', clinicId: this.data.clinicId }
      : { kind: 'setup_required' }
  }

  /** What a restart would find on disk. Pass it to a new instance. */
  get saved(): MemoryData {
    return { ...this.data }
  }

  /** Pushes a state the app did not ask for, such as a changed password. */
  emit(state: SessionState) {
    this.session = state
    this.listeners.forEach((cb) => cb(state))
  }

  async getSession() {
    this.check('getSession')
    return this.session
  }

  async onSessionChanged(cb: (s: SessionState) => void) {
    this.check('onSessionChanged')
    this.listeners.add(cb)
    return () => {
      this.listeners.delete(cb)
    }
  }

  async beginSetup(username: string, password: string, onProgress: (rows: number) => void) {
    this.check('beginSetup')
    if (username !== this.data.clinicId || password !== this.data.password) {
      throw new AdapterError('invalid_credentials')
    }
    onProgress(1)
    this.setupBegun = true
    return { clinicId: this.data.clinicId, recoveryCode: this.data.recoveryCode }
  }

  async finishSetup() {
    this.check('finishSetup')
    if (!this.setupBegun) throw new AdapterError('internal')
    this.data.setupComplete = true
    return this.unlock(null)
  }

  async loginWithPassword(password: string) {
    this.check('loginWithPassword')
    if (password !== this.data.password) throw new AdapterError('wrong_password')
    return this.unlock(null)
  }

  async loginWithRecoveryCode(code: string) {
    this.check('loginWithRecoveryCode')
    if (normalize(code) !== normalize(this.data.recoveryCode)) throw new AdapterError('wrong_recovery_code')
    return this.unlock('recovery_session')
  }

  async resetPc(secret: string, confirmation: string) {
    this.check('resetPc')
    if (confirmation !== 'RESET') throw new AdapterError('wrong_confirmation')
    if (secret !== this.data.password && normalize(secret) !== normalize(this.data.recoveryCode)) {
      throw new AdapterError('wrong_secret')
    }
    this.data.setupComplete = false
    this.setupBegun = false
    return (this.session = { kind: 'setup_required' })
  }

  async closeApp() {
    this.check('closeApp')
  }

  private check(method: keyof DataAdapter) {
    const error = this.errors[method]
    if (error) throw error
  }

  private unlock(notice: 'recovery_session' | null): SessionState {
    return (this.session = { kind: 'unlocked', clinicId: this.data.clinicId, notice })
  }
}
