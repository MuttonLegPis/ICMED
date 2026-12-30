import { clearMocks, mockIPC } from '@tauri-apps/api/mocks'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { AdapterError, type AdapterErrorCode, type CaseFileSort } from './DataAdapter'
import { DesktopSqliteAdapter } from './desktop'
import { createAdapter } from './index'
import { istToday } from '../ist-date'
import { MemoryAdapter } from './memory'
import type { ClinicId } from '../types/session'

afterEach(() => {
  clearMocks()
  // clearMocks leaves the object behind, and createAdapter tests for it.
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__')
  vi.unstubAllEnvs()
})

const rejectsWith = (call: Promise<unknown>, code: AdapterErrorCode) =>
  expect(call).rejects.toMatchObject({ name: 'AdapterError', code })

async function setUp(adapter = new MemoryAdapter()) {
  const { recoveryCode } = await adapter.beginSetup('vasna', 'preview-only', () => {})
  await adapter.finishSetup()
  return { adapter, recoveryCode }
}

describe('MemoryAdapter', () => {
  test('goes from setup_required to unlocked, and a restart is locked', async () => {
    const adapter = new MemoryAdapter()
    expect(await adapter.getSession()).toEqual({ kind: 'setup_required' })
    const onProgress = vi.fn()
    const { clinicId, recoveryCode } = await adapter.beginSetup('vasna', 'preview-only', onProgress)
    expect(clinicId).toBe('vasna')
    expect(recoveryCode).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){3}[0-9A-HJKMNP-TV-Z]{4}$/)
    expect(onProgress).toHaveBeenCalled()
    const unlocked = { kind: 'unlocked', clinicId: 'vasna', notice: null }
    expect(await adapter.finishSetup()).toEqual(unlocked)
    expect(await adapter.getSession()).toEqual(unlocked)
    const restarted = new MemoryAdapter(adapter.saved)
    expect(await restarted.getSession()).toEqual({ kind: 'locked', clinicId: 'vasna' })
    expect(await restarted.loginWithPassword('preview-only')).toEqual(unlocked)
  })

  test('stays setup_required without finishSetup', async () => {
    const adapter = new MemoryAdapter()
    await adapter.beginSetup('vasna', 'preview-only', () => {})
    expect(await adapter.getSession()).toEqual({ kind: 'setup_required' })
    expect(await new MemoryAdapter(adapter.saved).getSession()).toEqual({ kind: 'setup_required' })
  })

  test('rejects wrong setup, login and reset inputs with the matching code', async () => {
    await rejectsWith(new MemoryAdapter().beginSetup('vasna', 'nope', () => {}), 'invalid_credentials')
    await rejectsWith(new MemoryAdapter().beginSetup('vadodara', 'preview-only', () => {}), 'invalid_credentials')
    const { adapter } = await setUp()
    await rejectsWith(adapter.loginWithPassword('nope'), 'wrong_password')
    await rejectsWith(adapter.loginWithRecoveryCode('0000-0000-0000-0000'), 'wrong_recovery_code')
    await rejectsWith(adapter.resetPc('nope', 'RESET'), 'wrong_secret')
    await rejectsWith(adapter.resetPc('preview-only', 'reset'), 'wrong_confirmation')
  })

  test('says it is synced, or what a test set, and not syncing while the session has a notice', async () => {
    const { adapter, recoveryCode } = await setUp()
    const synced = { state: 'synced', waiting: 0, unsent: 0, refused: [], clockWrong: false, backupFailed: false, lastBackup: null, revision: 0 }
    expect(await adapter.getSyncStatus()).toMatchObject(synced)
    expect(await adapter.syncNow()).toMatchObject(synced)
    adapter.syncStatus = { ...adapter.syncStatus, state: 'syncing', waiting: 2, unsent: 2 }
    expect(await adapter.syncNow()).toEqual(adapter.syncStatus)
    await adapter.loginWithRecoveryCode(recoveryCode)
    expect(await adapter.getSyncStatus()).toEqual({ ...adapter.syncStatus, state: 'notSyncing' })
    expect(await adapter.syncNow()).toMatchObject({ state: 'notSyncing', waiting: 2 })
    await adapter.loginWithPassword('preview-only')
    expect(await adapter.getSyncStatus()).toEqual(adapter.syncStatus)
  })

  test('a recovery code login is unlocked with a notice', async () => {
    const { adapter, recoveryCode } = await setUp()
    const typed = ` ${recoveryCode.toLowerCase().replaceAll('-', ' ')} `
    expect(await adapter.loginWithRecoveryCode(typed)).toEqual({
      kind: 'unlocked',
      clinicId: 'vasna',
      notice: 'recovery_session',
    })
  })

  test('resetPc with the recovery code returns to setup', async () => {
    const { adapter, recoveryCode } = await setUp()
    expect(await adapter.resetPc(recoveryCode, 'RESET')).toEqual({ kind: 'setup_required' })
    expect(adapter.saved.setupComplete).toBe(false)
  })

  test('matches the same mobile, or the same words in any order, five names at most', async () => {
    const adapter = new MemoryAdapter()
    const add = (fullName: string, phone = '') =>
      adapter.registerPatient({ fullName, gender: 'female', age: null, phone, address: '' })
    await add('Kiran Shah', '98765 43210')
    for (let n = 0; n < 7; n++) await add('Asha Patel')
    const found = await adapter.findPatientMatches('patel  ASHA', '+91 9876543210')
    expect(found.sameMobile.map((p) => p.patientCode)).toEqual(['VAS-0001'])
    expect(found.similarName.map((p) => p.patientCode)).toEqual(['VAS-0008', 'VAS-0007', 'VAS-0006', 'VAS-0005', 'VAS-0004'])
    expect(found.moreSimilar).toBe(2)
    const nothing = { sameMobile: [], similarName: [], moreSimilar: 0 }
    expect(await adapter.findPatientMatches('', '987654321')).toEqual(nothing)
    expect(await adapter.findPatientMatches('Asha', '')).toEqual(nothing)
  })

  test('searches codes of both units, parts of a mobile and word starts, six at most', async () => {
    const adapter = new MemoryAdapter()
    const add = (fullName: string, phone = '') =>
      adapter.registerPatient({ fullName, gender: 'female', age: null, phone, address: '' })
    const id = await add('Shah Shilpa', '98765 43210')
    for (let n = 0; n < 7; n++) await add('Asha Patel')
    adapter.saved.patients.push({ ...(await adapter.getPatient(id)), id: 'vad', patientCode: 'VAD-0001', phone: null })
    const found = async (text: string) => (await adapter.searchPatients(text)).patients.map((p) => p.patientCode)
    expect(await found('1')).toEqual(['VAS-0001', 'VAD-0001'])
    expect(await found('vad 1')).toEqual(['VAD-0001'])
    expect(await found('6543')).toEqual(['VAS-0001'])
    expect(await found('+91 98765-43210')).toEqual(['VAS-0001'])
    expect(await found('654')).toEqual([])
    expect(await found('sh shah')).toEqual(['VAD-0001', 'VAS-0001'])
    expect(await found('hilpa')).toEqual([])
    expect(await found('   ')).toEqual([])
    const many = await adapter.searchPatients('pat as')
    expect([many.patients.length, many.more]).toEqual([6, 1])
    await adapter.saveVisit({ id: 'v1', patientId: id, date: '2026-12-01', complain: 'a', treatment: '', footnote: '' })
    expect((await adapter.searchPatients('shilpa')).patients.map((p) => p.lastVisit && istToday(new Date(p.lastVisit)))).toEqual(
      expect.arrayContaining(['2026-12-01', null]),
    )
  })

  test('lists case files by the four keys, from one unit or both, a page at a time', async () => {
    const adapter = new MemoryAdapter()
    const add = (fullName: string) => adapter.registerPatient({ fullName, gender: 'female', age: null, phone: '', address: '' })
    const bina = await add('bina')
    await add('Asha')
    adapter.saved.patients.push({ ...(await adapter.getPatient(bina)), id: 'vad', clinicId: 'vadodara', patientCode: 'VAD-0001', fullName: 'Chetan' })
    await adapter.saveVisit({ id: 'v1', patientId: bina, date: '2099-01-01', complain: 'a', treatment: '', footnote: '' })
    const names = async (sort: CaseFileSort, descending = false, unit: ClinicId | null = null, offset = 0) =>
      (await adapter.listCaseFiles({ unit, sort, descending, offset, limit: 2 })).map((p) => p.fullName)
    expect(await names('lastVisit', true)).toEqual(['bina', 'Chetan'])
    expect(await names('lastVisit', true, null, 2)).toEqual(['Asha'])
    expect(await names('name')).toEqual(['Asha', 'bina'])
    expect(await names('code', true)).toEqual(['Asha', 'bina'])
    expect(await names('unit')).toEqual(['Chetan', 'bina'])
    expect(await names('name', false, 'vadodara')).toEqual(['Chetan'])
  })

  test("lists today's visits of one unit or both, one row per patient, newest first", async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-30T12:00:00Z'))
    const adapter = new MemoryAdapter()
    const add = (fullName: string) => adapter.registerPatient({ fullName, gender: 'female', age: null, phone: '', address: '' })
    const asha = await add('Asha')
    const bina = await add('Bina')
    const visit = (id: string, patientId: string, clinicId: ClinicId, visitDate: string, treatment = '') =>
      adapter.saved.visits.push({ id, patientId, clinicId, visitDate, complain: '', treatment, footnote: '' })
    visit('1', asha, 'vadodara', '2026-12-30T03:00:00.000Z', 'there')
    visit('2', asha, 'vasna', '2026-12-30T05:00:00.000Z', 'here')
    visit('3', bina, 'vasna', '2026-12-30T04:00:00.000Z')
    visit('4', bina, 'vasna', '2026-12-29T18:29:59.999Z', 'yesterday')
    const rows = async (unit: ClinicId | null) =>
      (await adapter.listTodaysVisits(unit)).map((r) => [r.fullName, r.visitDate.slice(11, 16), r.treatment, r.visitCount, r.units])
    expect(await rows(null)).toEqual([
      ['Asha', '05:00', 'here', 2, ['vasna', 'vadodara']],
      ['Bina', '04:00', '', 1, ['vasna']],
    ])
    expect(await rows('vadodara')).toEqual([['Asha', '03:00', 'there', 1, ['vadodara']]])
    vi.useRealTimers()
  })

  test('forced errors and emitted states reach the caller', async () => {
    const adapter = new MemoryAdapter({ errors: { resetPc: new AdapterError('pending_changes', 3) } })
    await expect(adapter.resetPc('preview-only', 'RESET')).rejects.toMatchObject({ code: 'pending_changes', count: 3 })
    const seen = vi.fn()
    const stop = await adapter.onSessionChanged(seen)
    const state = { kind: 'startup_error', path: 'C:/x.db', code: 'E1' } as const
    adapter.emit(state)
    stop()
    adapter.emit({ kind: 'setup_required' })
    expect(seen.mock.calls).toEqual([[state]])
  })
})

describe('MemoryAdapter Trash', () => {
  test('a deleted visit leaves every read, is listed for both units, and comes back', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime('2026-12-30T06:00:00.000Z')
    const adapter = new MemoryAdapter()
    const patientId = await adapter.registerPatient({ fullName: 'Asha', gender: 'female', age: null, phone: '', address: '' })
    const input = { patientId, date: '2026-12-30', complain: 'Cough', treatment: '', footnote: '' }
    const b = await adapter.saveVisit({ id: 'b', ...input })
    await adapter.saveVisit({ id: 'a', ...input })
    // In the same millisecond, so only the id orders them.
    await adapter.deleteVisit('b')
    await adapter.deleteVisit('a')
    await adapter.deleteVisit('a')
    await adapter.deleteVisit('unknown')

    expect(await adapter.listVisits(patientId)).toEqual([])
    expect(await adapter.listTodaysVisits(null)).toEqual([])
    expect((await adapter.searchPatients('asha')).patients[0].lastVisit).toBeNull()
    const query = { unit: null, sort: 'name', descending: false, offset: 0, limit: 10 } as const
    expect((await adapter.listCaseFiles(query))[0].lastVisit).toBeNull()

    const trash = await new MemoryAdapter(adapter.saved).listTrash()
    expect(trash.map((row) => row.id)).toEqual(['a', 'b'])
    expect(trash[1]).toEqual({
      id: 'b',
      groupId: expect.any(String),
      fullName: 'Asha',
      patientCode: 'VAS-0001',
      duplicateCode: false,
      visitDate: b.visitDate,
      deletedAt: '2026-12-30T06:00:00.000Z',
      note: { complain: 'Cough', treatment: '', footnote: '' },
    })
    expect(trash[0].groupId).not.toBe(trash[1].groupId)

    await adapter.restore(trash[1].groupId)
    await adapter.restore(trash[1].groupId)
    await adapter.restore('unknown')
    expect(await adapter.listVisits(patientId)).toEqual([b])
    expect((await adapter.listTrash()).map((row) => row.id)).toEqual(['a'])
    vi.useRealTimers()
  })

  test('a deleted case file leaves every read, is one row, and comes back whole', async () => {
    const adapter = new MemoryAdapter()
    const person = { fullName: 'Asha', gender: 'female', age: null, phone: '9876543210', address: '' }
    const patientId = await adapter.registerPatient(person)
    const input = { patientId, date: istToday(), complain: '', treatment: '', footnote: '' }
    await adapter.saveVisit({ id: 'earlier', ...input })
    const kept = await adapter.saveVisit({ id: 'kept', ...input, complain: 'Cough' })
    await adapter.deleteVisit('earlier')

    await adapter.deleteCaseFile(patientId)
    const rows = await adapter.listTrash()
    await adapter.deleteCaseFile(patientId)
    await adapter.deleteCaseFile('unknown')

    expect(await adapter.listTrash()).toEqual(rows)
    expect(rows).toEqual([
      expect.objectContaining({
        id: patientId,
        fullName: 'Asha',
        visitDate: null,
        note: { complain: 'Cough', treatment: '', footnote: '' },
      }),
    ])
    await rejectsWith(adapter.getPatient(patientId), 'in_trash')
    await rejectsWith(adapter.getPatient('unknown'), 'internal')
    expect((await adapter.searchPatients('asha')).patients).toEqual([])
    expect(await adapter.listTodaysVisits(null)).toEqual([])
    const query = { unit: null, sort: 'name', descending: false, offset: 0, limit: 10 } as const
    expect(await adapter.listCaseFiles(query)).toEqual([])
    const matches = await adapter.findPatientMatches('Asha', '9876543210')
    expect([...matches.sameMobile, ...matches.similarName]).toEqual([])
    const next = await adapter.registerPatient({ ...person, fullName: 'Bina' })
    expect((await adapter.getPatient(next)).patientCode).toBe('VAS-0002')

    await adapter.restore(rows[0].groupId)
    expect(await adapter.listVisits(patientId)).toEqual([kept])
    expect((await adapter.getPatient(patientId)).fullName).toBe('Asha')
    expect((await adapter.listTrash()).map((row) => row.id)).toEqual(['earlier'])
  })

  test('a case file row has a note whenever the case file has a visit', async () => {
    const adapter = new MemoryAdapter()
    const patientId = await adapter.registerPatient({ fullName: 'Asha', gender: 'female', age: null, phone: '', address: '' })
    const input = { patientId, date: istToday(), treatment: '', footnote: '' }
    await adapter.saveVisit({ id: 'live', ...input, complain: 'unaware' })
    await adapter.saveVisit({ id: 'earlier', ...input, complain: 'trashed earlier' })
    await adapter.deleteVisit('earlier')
    await adapter.deleteCaseFile(patientId)
    expect((await adapter.listTrash())[0].note?.complain).toBe('unaware')

    // As pulled from the other unit, which did not know of the delete.
    const data = adapter.saved
    delete data.trash.live
    expect((await new MemoryAdapter(data).listTrash())[0].note?.complain).toBe('unaware')
    data.visits = data.visits.filter((v) => v.id === 'earlier')
    expect((await new MemoryAdapter(data).listTrash())[0].note?.complain).toBe('trashed earlier')
  })

  test('a case file without visits goes to Trash and comes back', async () => {
    const adapter = new MemoryAdapter()
    const id = await adapter.registerPatient({ fullName: 'Asha', gender: 'female', age: null, phone: '', address: '' })
    await adapter.deleteCaseFile(id)
    const [row] = await adapter.listTrash()
    expect(row).toMatchObject({ id, visitDate: null, note: null })
    await adapter.restore(row.groupId)
    expect((await adapter.getPatient(id)).fullName).toBe('Asha')
  })
})

describe('MemoryAdapter clinic header', () => {
  test('is blank at first, is stored trimmed, and is there after a restart', async () => {
    const { adapter } = await setUp()
    expect(await adapter.getClinicHeader()).toEqual({ name: '', address: '', phone: '' })
    const stored = { name: 'Asha Clinic', address: 'Station Road\nVadodara', phone: '98765' }
    const typed = { name: ' Asha Clinic ', address: 'Station Road\nVadodara\n', phone: '98765 ' }
    expect(await adapter.saveClinicHeader(typed)).toEqual(stored)
    expect(await new MemoryAdapter(adapter.saved).getClinicHeader()).toEqual(stored)
  })
})

describe('createAdapter', () => {
  test('uses the desktop adapter under Tauri, and getSession calls get_session', async () => {
    const commands: string[] = []
    mockIPC((cmd) => {
      commands.push(cmd)
      return { kind: 'setup_required' }
    })
    const adapter = await createAdapter()
    expect(adapter).toBeInstanceOf(DesktopSqliteAdapter)
    expect(await adapter.getSession()).toEqual({ kind: 'setup_required' })
    expect(commands).toEqual(['get_session'])
  })

  test('uses memory in a dev browser and throws in a production one', async () => {
    expect(await createAdapter()).toBeInstanceOf(MemoryAdapter)
    window.history.replaceState(null, '', '/?locked')
    expect(await (await createAdapter()).getSession()).toEqual({ kind: 'locked', clinicId: 'vasna' })
    window.history.replaceState(null, '', '/')
    vi.stubEnv('DEV', false)
    await expect(createAdapter()).rejects.toThrow('Tauri')
  })
})

const sources = import.meta.glob<string>('/src/**/*.{ts,vue}', { query: '?raw', import: 'default', eager: true })

const importsTauri = (path: string, source: string) =>
  path !== '/src/adapters/desktop.ts' && !path.endsWith('.test.ts') && /['"`]@tauri-apps\//.test(source)

describe('import rule', () => {
  test('fails on a sample that imports the Tauri API', () => {
    expect(importsTauri('/src/views/Sample.vue', "import { invoke } from '@tauri-apps/api/core'")).toBe(true)
    expect(importsTauri('/src/sample.ts', "await import('@tauri-apps/api/event')")).toBe(true)
  })

  test('passes on the real tree', () => {
    expect(Object.keys(sources)).toContain('/src/adapters/desktop.ts')
    expect(Object.keys(sources)).toContain('/src/App.vue')
    expect(Object.entries(sources).filter(([path, source]) => importsTauri(path, source)).map(([path]) => path)).toEqual([])
  })
})
