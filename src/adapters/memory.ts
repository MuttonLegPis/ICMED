// In-memory adapter for screen tests and the browser preview. Never part of a release build.
import { istToday } from '../ist-date'
import type { ClinicId, SessionState } from '../types/session'
import {
  AdapterError,
  newestVisitFirst,
  type CaseFileQuery,
  type CaseFileRow,
  type ClinicHeader,
  type DataAdapter,
  type Patient,
  type PatientInput,
  type Untouched,
  type PatientMatches,
  type SearchResults,
  type SyncStatus,
  type TodayRow,
  type TrashRow,
  type Visit,
  type VisitInput,
} from './DataAdapter'

export interface MemoryData {
  clinicId: ClinicId
  password: string
  recoveryCode: string
  setupComplete: boolean
  patients: Patient[]
  visits: (Visit & { patientId: string })[]
  /** Which records are in Trash: visits by their id, patients by patientKey. */
  trash: Record<string, { groupId: string; deletedAt: string }>
  header: ClinicHeader
}

export type MemoryOptions = Partial<MemoryData> & {
  errors?: Partial<Record<keyof DataAdapter, AdapterError>>
}

// Same rule as Rust: any case, spaces and hyphens ignored, O is 0, I and L are 1.
const normalize = (code: string) => code.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')

const mobile = (text: string | null) => (text ?? '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '')
const words = (text: string) => text.toLowerCase().split(/[\s!-/:-@[-`{-~]+/).filter(Boolean)
// A short rule for previews and screen tests; the full one is in Rust.
const CODE_TEXT = /^\s*(VAS|VAD)?[\s-]*0*(\d{1,9})\s*$/i

/** True when every typed word starts a different word of the name. */
function startsWords(typed: string[], name: string) {
  const left = words(name)
  // Longest first, so a short word cannot take the only word a longer one starts.
  return [...typed]
    .sort((a, b) => b.length - a.length)
    .every((word) => {
      const at = left.findIndex((other) => other.startsWith(word))
      return at >= 0 && left.splice(at, 1).length > 0
    })
}

// A patient and a visit made by a test may have the same id.
const patientKey = (id: string) => `patient:${id}`

const codeNumber = (p: Patient) => Number(p.patientCode?.slice(4) ?? 0)
const newestFirst = (a: Patient, b: Patient) => codeNumber(b) - codeNumber(a) || a.id.localeCompare(b.id)

export class MemoryAdapter implements DataAdapter {
  /** What the two sync calls answer. A test may set it. */
  syncStatus: SyncStatus = {
    state: 'synced',
    waiting: 0,
    unsent: 0,
    secondsSinceSync: 0,
    refused: [],
    clockWrong: false,
    backupFailed: false,
    lastBackup: null,
    revision: 0,
  }
  private data: MemoryData
  private errors: NonNullable<MemoryOptions['errors']>
  private session: SessionState
  private setupBegun = false
  private mayClose?: () => Promise<boolean>
  private listeners = new Set<(s: SessionState) => void>()

  constructor({ errors = {}, ...saved }: MemoryOptions = {}) {
    this.data = {
      clinicId: 'vasna',
      password: 'preview-only',
      recoveryCode: 'ABCD-EFGH-JKMN-PQRS',
      setupComplete: false,
      patients: [],
      visits: [],
      trash: {},
      header: { name: '', address: '', phone: '' },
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

  async onCloseRequested(mayClose: () => Promise<boolean>) {
    this.check('onCloseRequested')
    this.mayClose = mayClose
    return () => {
      this.mayClose = undefined
    }
  }

  // The patient methods need no session here: the core enforces that, and screen tests fake one.
  async registerPatient(input: PatientInput) {
    this.check('registerPatient')
    const prefix = this.data.clinicId === 'vasna' ? 'VAS' : 'VAD'
    const numbers = this.data.patients
      .filter((p) => p.patientCode?.startsWith(`${prefix}-`))
      .map((p) => Number(p.patientCode!.slice(4)))
    const today = istToday()
    const id = crypto.randomUUID()
    this.data.patients.push({
      id,
      clinicId: this.data.clinicId,
      patientCode: `${prefix}-${String(Math.max(0, ...numbers) + 1).padStart(4, '0')}`,
      fullName: input.fullName.trim(),
      gender: input.gender,
      age: input.age,
      ageRecordedOn: input.age === null ? null : today,
      phone: input.phone.trim() || null,
      address: input.address.trim() || null,
      openedDate: today,
      duplicateCode: false,
    })
    return id
  }

  async updatePatient(id: string, input: PatientInput, keepAge: boolean, untouched: Untouched = {}) {
    this.check('updatePatient')
    const patient = this.data.patients.find((p) => p.id === id)
    if (!patient) throw new AdapterError('internal')
    Object.assign(patient, {
      ...(!untouched.name && { fullName: input.fullName.trim() }),
      ...(!untouched.gender && { gender: input.gender }),
      ...(!untouched.phone && { phone: input.phone.trim() || null }),
      ...(!untouched.address && { address: input.address.trim() || null }),
      ...(!keepAge && { age: input.age, ageRecordedOn: input.age === null ? null : istToday() }),
    })
  }

  async getPatient(id: string) {
    this.check('getPatient')
    const patient = this.data.patients.find((p) => p.id === id)
    if (!patient) throw new AdapterError('internal')
    if (this.data.trash[patientKey(id)]) throw new AdapterError('in_trash')
    return { ...patient }
  }

  // Codes, mobiles from 4 digits on, and names by word start. The spelling rules are only in Rust.
  async searchPatients(text: string): Promise<SearchResults> {
    this.check('searchPatients')
    const compact = text.replace(/[\s+-]/g, '')
    const [, prefix, digits] = CODE_TEXT.exec(compact) ?? []
    const rows = this.livePatients()
      .map((p) => ({ ...p, lastVisit: this.lastVisit(p.id) }))
      .sort(
        (a, b) =>
          (b.lastVisit ?? b.openedDate ?? '').localeCompare(a.lastVisit ?? a.openedDate ?? '') ||
          (a.patientCode ?? '').localeCompare(b.patientCode ?? ''),
      )
    let found: typeof rows
    if (digits !== undefined || /^\d+$/.test(compact)) {
      const own = this.data.clinicId === 'vasna' ? 'VAS' : 'VAD'
      const units = prefix ? [prefix.toUpperCase()] : [own, own === 'VAS' ? 'VAD' : 'VAS']
      found = digits === undefined ? [] : units.flatMap((unit) => rows.filter((p) => p.patientCode === `${unit}-${digits.padStart(4, '0')}`))
      if (/^\d{4,}$/.test(compact)) {
        found.push(...rows.filter((p) => !found.includes(p) && mobile(p.phone).includes(mobile(compact))))
      }
    } else {
      const typed = words(text)
      found = typed.length ? rows.filter((p) => startsWords(typed, p.fullName)) : []
    }
    return { patients: found.slice(0, 6), more: Math.max(0, found.length - 6) }
  }

  // The core's order in short form: the chosen column, then the code.
  async listCaseFiles({ unit, sort, descending, offset, limit }: CaseFileQuery) {
    this.check('listCaseFiles')
    const day = (p: CaseFileRow) => (p.lastVisit ? istToday(new Date(p.lastVisit)) : (p.openedDate ?? ''))
    const byCode = (a: Patient, b: Patient) =>
      (a.patientCode ?? '').slice(0, 3).localeCompare((b.patientCode ?? '').slice(0, 3)) || codeNumber(a) - codeNumber(b)
    const column = {
      name: (a: CaseFileRow, b: CaseFileRow) => a.fullName.toLowerCase().localeCompare(b.fullName.toLowerCase()),
      code: byCode,
      lastVisit: (a: CaseFileRow, b: CaseFileRow) => day(a).localeCompare(day(b)),
      unit: (a: CaseFileRow, b: CaseFileRow) => a.clinicId.localeCompare(b.clinicId),
    }[sort]
    return this.livePatients()
      .filter((p) => unit === null || p.clinicId === unit)
      .map((p) => ({ ...p, lastVisit: this.lastVisit(p.id) }))
      .sort(
        (a, b) =>
          (descending ? -column(a, b) : column(a, b)) ||
          (sort === 'unit' ? day(b).localeCompare(day(a)) : 0) ||
          byCode(a, b),
      )
      .slice(offset, offset + limit)
  }

  async listTodaysVisits(unit: ClinicId | null): Promise<TodayRow[]> {
    this.check('listTodaysVisits')
    const today = istToday()
    const rows = new Map<string, TodayRow>()
    const visits = this.liveVisits()
      .filter((v) => (unit === null || v.clinicId === unit) && istToday(new Date(v.visitDate)) === today)
      .sort(newestVisitFirst)
    for (const visit of visits) {
      const row = rows.get(visit.patientId)
      if (row) {
        row.visitCount++
        if (!row.units.includes(visit.clinicId)) row.units.push(visit.clinicId)
        continue
      }
      const patient = this.data.patients.find((p) => p.id === visit.patientId)
      const { visitDate, treatment, clinicId } = visit
      if (patient) rows.set(patient.id, { ...patient, visitDate, treatment, visitCount: 1, units: [clinicId] })
    }
    return [...rows.values()]
  }

  private livePatients() {
    return this.data.patients.filter((p) => !this.data.trash[patientKey(p.id)])
  }

  private liveVisits() {
    return this.data.visits.filter((v) => !this.data.trash[v.id])
  }

  private lastVisit(patientId: string) {
    const dates = this.liveVisits().filter((v) => v.patientId === patientId).map((v) => v.visitDate)
    return dates.sort().at(-1) ?? null
  }

  // The same mobile, or the same words in any order. The spelling rules are only in Rust.
  async findPatientMatches(name: string, phone: string): Promise<PatientMatches> {
    this.check('findPatientMatches')
    const sorted = (text: string) => words(text).sort().join(' ')
    const newest = this.livePatients().map((p) => ({ ...p })).sort(newestFirst)
    const number = mobile(phone)
    const sameMobile = number.length === 10 ? newest.filter((p) => mobile(p.phone) === number) : []
    const typed = sorted(name)
    const similar = typed ? newest.filter((p) => !sameMobile.includes(p) && sorted(p.fullName) === typed) : []
    return { sameMobile, similarName: similar.slice(0, 5), moreSimilar: Math.max(0, similar.length - 5) }
  }

  async listVisits(patientId: string) {
    this.check('listVisits')
    return this.liveVisits()
      .filter((v) => v.patientId === patientId)
      .map(({ patientId: _, ...visit }) => visit)
      .sort(newestVisitFirst)
  }

  async saveVisit({ id, patientId, date, complain, treatment, footnote }: VisitInput) {
    this.check('saveVisit')
    const at = this.data.visits.findIndex((v) => v.id === id)
    const old = this.data.visits[at]
    const from = old ? new Date(old.visitDate) : new Date()
    // Moved by whole days, so the India time of day stays, as in Rust.
    const moved = from.getTime() + Date.parse(date) - Date.parse(istToday(from))
    const visit: Visit = {
      id,
      clinicId: old?.clinicId ?? this.data.clinicId,
      visitDate: new Date(moved).toISOString(),
      complain,
      treatment,
      footnote,
    }
    this.data.visits.splice(old ? at : this.data.visits.length, 1, { ...visit, patientId })
    return visit
  }

  async deleteVisit(id: string) {
    this.check('deleteVisit')
    if (this.liveVisits().some((v) => v.id === id)) {
      this.data.trash[id] = { groupId: crypto.randomUUID(), deletedAt: new Date().toISOString() }
    }
  }

  async deleteCaseFile(patientId: string) {
    this.check('deleteCaseFile')
    if (!this.livePatients().some((p) => p.id === patientId)) return
    const entry = { groupId: crypto.randomUUID(), deletedAt: new Date().toISOString() }
    const visits = this.liveVisits().filter((v) => v.patientId === patientId)
    for (const key of [patientKey(patientId), ...visits.map((v) => v.id)]) this.data.trash[key] = entry
  }

  async restore(groupId: string) {
    this.check('restore')
    for (const [id, entry] of Object.entries(this.data.trash)) {
      if (entry.groupId === groupId) delete this.data.trash[id]
    }
  }

  async listTrash() {
    this.check('listTrash')
    const { patients, visits, trash } = this.data
    const note = ({ complain, treatment, footnote }: Visit) => ({ complain, treatment, footnote })
    return patients
      .flatMap(({ id, fullName, patientCode, duplicateCode }): TrashRow[] => {
        const who = { fullName, patientCode, duplicateCode }
        const own = visits.filter((v) => v.patientId === id).sort(newestVisitFirst)
        const whole = trash[patientKey(id)]
        if (whole) {
          const newest = own.find((v) => !trash[v.id] || trash[v.id].groupId === whole.groupId) ?? own[0]
          return [{ id, ...whole, ...who, visitDate: null, note: newest ? note(newest) : null }]
        }
        return own.flatMap((v) =>
          trash[v.id] ? [{ id: v.id, ...trash[v.id], ...who, visitDate: v.visitDate, note: note(v) }] : [],
        )
      })
      .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt) || a.id.localeCompare(b.id))
  }

  async getClinicHeader() {
    this.check('getClinicHeader')
    return { ...this.data.header }
  }

  // The limits are only in Rust.
  async saveClinicHeader({ name, address, phone }: ClinicHeader) {
    this.check('saveClinicHeader')
    this.data.header = { name: name.trim(), address: address.trim(), phone: phone.trim() }
    return { ...this.data.header }
  }

  async getSyncStatus() {
    this.check('getSyncStatus')
    return this.answeredStatus()
  }

  async syncNow() {
    this.check('syncNow')
    return this.answeredStatus()
  }

  // A session with a notice has no password, so it cannot sync.
  private answeredStatus(): SyncStatus {
    const noticed = this.session.kind === 'unlocked' && this.session.notice !== null
    return { ...this.syncStatus, ...(noticed && { state: 'notSyncing' }) }
  }

  private check(method: keyof DataAdapter) {
    const error = this.errors[method]
    if (error) throw error
  }

  private unlock(notice: 'recovery_session' | null): SessionState {
    return (this.session = { kind: 'unlocked', clinicId: this.data.clinicId, notice })
  }
}
