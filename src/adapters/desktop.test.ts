import { emit } from '@tauri-apps/api/event'
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { DesktopSqliteAdapter } from './desktop'

afterEach(() => {
  clearMocks()
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__')
})

const adapter = new DesktopSqliteAdapter()

/** What Rust does with `Channel::send`. */
function send(channel: unknown, index: number, message: number) {
  const { runCallback } = (window as any).__TAURI_INTERNALS__
  runCallback((channel as { id: number }).id, { index, message })
}

test('each method calls its command with camelCase arguments', async () => {
  const calls: unknown[][] = []
  mockIPC((cmd, args) => {
    calls.push([cmd, { ...(args as object) }])
    return null
  })
  await adapter.getSession()
  await adapter.finishSetup()
  await adapter.loginWithPassword('pw')
  await adapter.loginWithRecoveryCode('code')
  await adapter.resetPc('pw', 'RESET')
  await adapter.closeApp()
  await adapter.beginSetup('vasna', 'pw', () => {})
  const input = { fullName: 'A', gender: 'female', age: null, phone: '', address: '' }
  await adapter.registerPatient(input)
  await adapter.getPatient('p1')
  await adapter.searchPatients('vas 12')
  const query = { unit: null, sort: 'lastVisit', descending: true, offset: 0, limit: 50 } as const
  await adapter.listCaseFiles(query)
  await adapter.listTodaysVisits('vasna')
  await adapter.findPatientMatches('Asha Patel', '98765')
  await adapter.updatePatient('p1', input, true)
  const visit = { id: 'v1', patientId: 'p1', date: '2026-12-30', complain: 'a', treatment: '', footnote: '' }
  await adapter.listVisits('p1')
  await adapter.saveVisit(visit)
  await adapter.deleteVisit('v1')
  await adapter.deleteCaseFile('p1')
  await adapter.restore('g1')
  await adapter.listTrash()
  await adapter.getClinicHeader()
  const header = { name: 'A', address: 'B', phone: '1' }
  await adapter.saveClinicHeader(header)
  expect(calls).toEqual([
    ['get_session', {}],
    ['finish_setup', {}],
    ['login_with_password', { password: 'pw' }],
    ['login_with_recovery_code', { code: 'code' }],
    ['reset_pc', { secret: 'pw', confirmation: 'RESET' }],
    ['close_app', {}],
    ['begin_setup', { username: 'vasna', password: 'pw', onProgress: expect.anything() }],
    ['register_patient', { input }],
    ['get_patient', { id: 'p1' }],
    ['search_patients', { text: 'vas 12' }],
    ['list_case_files', { query }],
    ['list_todays_visits', { unit: 'vasna' }],
    ['find_patient_matches', { name: 'Asha Patel', phone: '98765' }],
    ['update_patient', { id: 'p1', input, keepAge: true }],
    ['list_visits', { patientId: 'p1' }],
    ['save_visit', { input: visit }],
    ['delete_visit', { id: 'v1' }],
    ['delete_case_file', { patientId: 'p1' }],
    ['restore', { groupId: 'g1' }],
    ['list_trash', {}],
    ['get_clinic_header', {}],
    ['save_clinic_header', { header }],
  ])
})

test('the sync calls take no arguments and give the answer unchanged', async () => {
  const calls: unknown[][] = []
  const status = {
    state: 'notSyncing',
    waiting: 1,
    unsent: 2,
    secondsSinceSync: null,
    refused: ['A'],
    clockWrong: true,
    backupFailed: true,
    lastBackup: '2026-12-27',
    revision: 3,
  }
  mockIPC((cmd, args) => {
    calls.push([cmd, { ...(args as object) }])
    return status
  })
  expect(await adapter.getSyncStatus()).toEqual(status)
  expect(await adapter.syncNow()).toEqual(status)
  expect(calls).toEqual([
    ['get_sync_status', {}],
    ['sync_now', {}],
  ])
})

test('progress messages reach onProgress as numbers, and none after the answer', async () => {
  const onProgress = vi.fn()
  let channel: unknown
  mockIPC((_cmd, args) => {
    channel = (args as { onProgress: unknown }).onProgress
    send(channel, 0, 0)
    send(channel, 1, 500)
    return { clinicId: 'vasna', recoveryCode: 'x' }
  })
  expect(await adapter.beginSetup('vasna', 'pw', onProgress)).toEqual({ clinicId: 'vasna', recoveryCode: 'x' })
  // A late message would put the screen back to "Downloading" and hide the recovery code.
  send(channel, 2, 900)
  expect(onProgress.mock.calls).toEqual([[0], [500]])
})

describe('a rejected call becomes an AdapterError', () => {
  const failingWith = (value: unknown) =>
    mockIPC(() => {
      throw value
    })

  test('with its code and count', async () => {
    failingWith({ code: 'pending_changes', count: 3 })
    await expect(adapter.resetPc('pw', 'RESET')).rejects.toMatchObject({
      name: 'AdapterError',
      code: 'pending_changes',
      count: 3,
    })
  })

  test.each(['getSyncStatus', 'syncNow'] as const)('from %s too', async (method) => {
    failingWith({ code: 'database' })
    await expect(adapter[method]()).rejects.toMatchObject({ name: 'AdapterError', code: 'internal' })
  })

  test.each([[{ code: 'database' }], ['missing required key password'], [null]])(
    'and %j becomes internal',
    async (value) => {
      failingWith(value)
      await expect(adapter.loginWithPassword('pw')).rejects.toMatchObject({ name: 'AdapterError', code: 'internal' })
    },
  )
})

test('onSessionChanged delivers payloads until it is stopped', async () => {
  mockIPC(() => {}, { shouldMockEvents: true })
  const seen = vi.fn()
  const stop = await adapter.onSessionChanged(seen)
  const state = { kind: 'unlocked', clinicId: 'vasna', notice: 'password_changed' }
  await emit('session-changed', state)
  await stop()
  await emit('session-changed', { kind: 'setup_required' })
  expect(seen.mock.calls).toEqual([[state]])
})

test.each([
  [true, 1],
  [false, 0],
])('onCloseRequested: an answer of %s destroys the window %i times', async (answer, times) => {
  mockWindows('main')
  const commands: string[] = []
  mockIPC((cmd) => void commands.push(cmd), { shouldMockEvents: true })
  const mayClose = vi.fn(async () => answer)
  await adapter.onCloseRequested(mayClose)
  await emit('tauri://close-requested')
  await new Promise((resolve) => setTimeout(resolve))
  expect(mayClose).toHaveBeenCalledOnce()
  expect(commands.filter((cmd) => cmd === 'plugin:window|destroy')).toHaveLength(times)
})
