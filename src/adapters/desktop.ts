// The only source file that may import from the Tauri packages.
import { Channel, invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import type { ClinicId, SessionState } from '../types/session'
import {
  ADAPTER_ERROR_CODES,
  AdapterError,
  type CaseFileQuery,
  type CaseFileRow,
  type ClinicHeader,
  type DataAdapter,
  type Patient,
  type PatientInput,
  type PatientMatches,
  type SearchResults,
  type SyncStatus,
  type TodayRow,
  type TrashRow,
  type Untouched,
  type Visit,
  type VisitInput,
} from './DataAdapter'

// Only the code and count are kept: a message from Tauri could quote an argument.
function toAdapterError(error: unknown): AdapterError {
  const { code, count } = (error ?? {}) as { code?: unknown; count?: unknown }
  return new AdapterError(
    ADAPTER_ERROR_CODES.find((known) => known === code) ?? 'internal',
    typeof count === 'number' ? count : undefined,
  )
}

// The command names and argument names must match src-tauri/src/commands.rs.
const call = <T>(command: string, args?: Record<string, unknown>): Promise<T> =>
  invoke<T>(command, args).catch((error: unknown) => {
    throw toAdapterError(error)
  })

export class DesktopSqliteAdapter implements DataAdapter {
  getSession = () => call<SessionState>('get_session')

  onSessionChanged = (cb: (s: SessionState) => void) =>
    listen<SessionState>('session-changed', (event) => cb(event.payload))

  async beginSetup(username: string, password: string, onProgress: (rows: number) => void) {
    let answered = false
    // A progress message can arrive after the answer, and must not move the screen back.
    const channel = new Channel<number>((rows) => {
      if (!answered) onProgress(rows)
    })
    try {
      return await call<{ clinicId: ClinicId; recoveryCode: string }>('begin_setup', {
        username,
        password,
        onProgress: channel,
      })
    } finally {
      answered = true
    }
  }

  finishSetup = () => call<SessionState>('finish_setup')
  loginWithPassword = (password: string) => call<SessionState>('login_with_password', { password })
  loginWithRecoveryCode = (code: string) => call<SessionState>('login_with_recovery_code', { code })
  resetPc = (secret: string, confirmation: string) => call<SessionState>('reset_pc', { secret, confirmation })
  closeApp = () => call<void>('close_app')
  // Tauri holds every close while this listens, then destroys the window unless prevented.
  onCloseRequested = (mayClose: () => Promise<boolean>) =>
    getCurrentWindow().onCloseRequested(async (event) => {
      if (!(await mayClose())) event.preventDefault()
    })
  registerPatient = (input: PatientInput) => call<string>('register_patient', { input })
  getPatient = (id: string) => call<Patient>('get_patient', { id })
  searchPatients = (text: string) => call<SearchResults>('search_patients', { text })
  listCaseFiles = (query: CaseFileQuery) => call<CaseFileRow[]>('list_case_files', { query })
  listTodaysVisits = (unit: ClinicId | null) => call<TodayRow[]>('list_todays_visits', { unit })
  findPatientMatches = (name: string, phone: string) => call<PatientMatches>('find_patient_matches', { name, phone })
  updatePatient = (id: string, input: PatientInput, keepAge: boolean, untouched?: Untouched) =>
    call<void>('update_patient', { id, input, keepAge, untouched })
  listVisits = (patientId: string) => call<Visit[]>('list_visits', { patientId })
  saveVisit = (input: VisitInput) => call<Visit>('save_visit', { input })
  deleteVisit = (id: string) => call<void>('delete_visit', { id })
  deleteCaseFile = (patientId: string) => call<void>('delete_case_file', { patientId })
  restore = (groupId: string) => call<void>('restore', { groupId })
  listTrash = () => call<TrashRow[]>('list_trash')
  getClinicHeader = () => call<ClinicHeader>('get_clinic_header')
  saveClinicHeader = (header: ClinicHeader) => call<ClinicHeader>('save_clinic_header', { header })
  getSyncStatus = () => call<SyncStatus>('get_sync_status')
  syncNow = () => call<SyncStatus>('sync_now')
}
