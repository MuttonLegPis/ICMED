import { inject, type InjectionKey } from 'vue'
import type { ClinicId, SessionState } from '../types/session'

export const ADAPTER_ERROR_CODES = [
  'invalid_credentials', 'server_unreachable', 'server_error', 'locked_out',
  'download_failed', 'wrong_password', 'wrong_password_offline',
  'password_changed_offline', 'wrong_recovery_code', 'wrong_secret',
  'wrong_confirmation', 'pending_changes', 'in_trash', 'internal',
] as const

export type AdapterErrorCode = (typeof ADAPTER_ERROR_CODES)[number]

export class AdapterError extends Error {
  code: AdapterErrorCode
  count?: number

  constructor(code: AdapterErrorCode, count?: number) {
    super(code)
    this.name = 'AdapterError'
    this.code = code
    this.count = count
  }
}

export interface Patient {
  id: string
  clinicId: ClinicId
  patientCode: string | null
  fullName: string
  gender: string // 'male' | 'female' | 'other' for rows this app writes
  age: number | null
  ageRecordedOn: string | null // YYYY-MM-DD
  phone: string | null
  address: string | null
  openedDate: string | null // YYYY-MM-DD, from the case file
  duplicateCode: boolean // another non-trashed patient has the same code
}

export interface PatientInput {
  fullName: string
  gender: string
  age: number | null
  phone: string // '' means none
  address: string // '' means none
}

/** The fields an edit form did not touch: the stored value stays, whatever the input holds. */
export type Untouched = Partial<Record<'name' | 'gender' | 'phone' | 'address', boolean>>

export interface CaseFileRow extends Patient {
  lastVisit: string | null // UTC instant of the newest visit, at either unit
}

/** One patient's visits of today. */
export interface TodayRow extends Patient {
  visitDate: string // UTC instant of the newest of them
  treatment: string // HTML of the newest of them, '' means none
  visitCount: number
  units: ClinicId[] // the units that wrote them
}

export type CaseFileSort = 'name' | 'code' | 'lastVisit' | 'unit'

export interface CaseFileQuery {
  unit: ClinicId | null // the registering unit; null means both
  sort: CaseFileSort
  descending: boolean
  offset: number
  limit: number
}

export interface SearchResults {
  patients: CaseFileRow[] // the best six
  more: number // matches beyond those
}

export interface PatientMatches {
  sameMobile: Patient[]
  similarName: Patient[] // at most 5
  moreSimilar: number // similar names beyond those 5
}

export interface Visit {
  id: string
  clinicId: ClinicId // the unit that wrote it
  visitDate: string // UTC instant, 2026-12-30T05:12:09.123Z
  complain: string // HTML, '' means empty
  treatment: string
  footnote: string
}

export interface VisitInput {
  id: string // made by the page with crypto.randomUUID(), kept for every later save
  patientId: string
  date: string // YYYY-MM-DD in India
  complain: string
  treatment: string
  footnote: string
}

export interface TrashNote {
  complain: string // HTML, '' means none
  treatment: string
  footnote: string
}

/** One entry of the Trash page. */
export interface TrashRow {
  id: string // the visit's, or the patient's for a whole case file
  groupId: string
  fullName: string
  patientCode: string | null
  duplicateCode: boolean
  visitDate: string | null // UTC instant; null means a whole case file
  deletedAt: string // UTC instant
  note: TrashNote | null // of the visit, or of the newest visit of the group; null means no visits
}

/** What this PC prints at the top of the page; '' means none. */
export interface ClinicHeader {
  name: string
  address: string
  phone: string
}

export interface SyncStatus {
  state: 'synced' | 'syncing' | 'offline' | 'notSyncing'
  waiting: number // unsent records without the refused ones
  unsent: number // every record the server has not accepted
  secondsSinceSync: number | null // by the app's own clock; null before the first sync
  refused: string[] // names of patients with a record the server refused
  clockWrong: boolean
  backupFailed: boolean // the last backup attempt did not succeed
  lastBackup: string | null // YYYY-MM-DD of the newest backup, only while backupFailed; null: none
  revision: number // rises when records from the server were stored
}

/** The order Rust lists visits in. */
export const newestVisitFirst = (a: Visit, b: Visit) =>
  b.visitDate.localeCompare(a.visitDate) || b.id.localeCompare(a.id)

export interface DataAdapter {
  getSession(): Promise<SessionState>
  onSessionChanged(cb: (s: SessionState) => void): Promise<() => void>
  beginSetup(
    username: string,
    password: string,
    onProgress: (rows: number) => void,
  ): Promise<{ clinicId: ClinicId; recoveryCode: string }>
  finishSetup(): Promise<SessionState>
  loginWithPassword(password: string): Promise<SessionState>
  loginWithRecoveryCode(code: string): Promise<SessionState>
  resetPc(secret: string, confirmation: string): Promise<SessionState>
  closeApp(): Promise<void>
  /** Asks before the window closes; it closes only on true. Resolves to a function that stops asking. */
  onCloseRequested(mayClose: () => Promise<boolean>): Promise<() => void>
  /** Resolves to the new patient's id. */
  registerPatient(input: PatientInput): Promise<string>
  /** Rejects if the patient is missing, with in_trash if trashed. */
  getPatient(id: string): Promise<Patient>
  /** Patients of both units who match the typed code, name or mobile number. */
  searchPatients(text: string): Promise<SearchResults>
  /** One page of all case files, sorted over all of them. */
  listCaseFiles(query: CaseFileQuery): Promise<CaseFileRow[]>
  /** Who was seen today in India, newest first, by the unit of the visit; null means both. */
  listTodaysVisits(unit: ClinicId | null): Promise<TodayRow[]>
  /** Patients of both units who may be the one being registered. */
  findPatientMatches(name: string, phone: string): Promise<PatientMatches>
  /** With keepAge, the stored age and its date stay and input.age is ignored; untouched fields stay too. */
  updatePatient(id: string, input: PatientInput, keepAge: boolean, untouched?: Untouched): Promise<void>
  /** Both units' visits of one patient, newest first. */
  listVisits(patientId: string): Promise<Visit[]>
  /** Adds the visit, or changes the one with the same id. */
  saveVisit(input: VisitInput): Promise<Visit>
  /** Moves a visit to Trash. One that already is there counts as done. */
  deleteVisit(id: string): Promise<void>
  /** Moves a patient, the case file and its visits to Trash together. One already there counts as done. */
  deleteCaseFile(patientId: string): Promise<void>
  /** Brings back what was trashed together. A live group counts as done. */
  restore(groupId: string): Promise<void>
  /** Both units' Trash, newest deletion first, then by id. */
  listTrash(): Promise<TrashRow[]>
  /** This PC's own print header. It is never synced. */
  getClinicHeader(): Promise<ClinicHeader>
  /** Resolves to what was stored: the values without outer spaces. */
  saveClinicHeader(header: ClinicHeader): Promise<ClinicHeader>
  /** How sync stands. Rejects while the app is locked. */
  getSyncStatus(): Promise<SyncStatus>
  /** Runs a cycle now. Resolves with the status once that cycle has ended. */
  syncNow(): Promise<SyncStatus>
}

export const adapterKey: InjectionKey<DataAdapter> = Symbol('DataAdapter')

export function useAdapter(): DataAdapter {
  const adapter = inject(adapterKey)
  if (!adapter) throw new Error('No DataAdapter was provided')
  return adapter
}
