import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, test, vi } from 'vitest'
import { AdapterError, adapterKey } from './adapters/DataAdapter'
import { MemoryAdapter } from './adapters/memory'
import App from './App.vue'
import { mayClose } from './before-close'
import { createAppRouter } from './router'
import type { SessionState } from './types/session'

const mounted: { unmount(): void }[] = []

afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
})

async function start(adapter = new MemoryAdapter(), router = createAppRouter()) {
  const app = mount(App, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(app)
  await flushPromises()
  return app
}

function answering(state: SessionState, adapter = new MemoryAdapter()) {
  vi.spyOn(adapter, 'getSession').mockResolvedValue(state)
  return adapter
}

const unlocked: SessionState = { kind: 'unlocked', clinicId: 'vasna', notice: null }

test('renders nothing until getSession answers', async () => {
  const adapter = new MemoryAdapter()
  let answer!: (s: SessionState) => void
  vi.spyOn(adapter, 'getSession').mockReturnValue(new Promise((resolve) => (answer = resolve)))
  const app = await start(adapter)
  expect(app.text()).toBe('')
  answer({ kind: 'locked', clinicId: 'vasna' })
  await flushPromises()
  expect(app.get('h1').text()).toBe('Vasna Unit')
})

test.each<[SessionState, string]>([
  [{ kind: 'setup_required' }, 'Set up this PC'],
  [{ kind: 'locked', clinicId: 'vadodara' }, 'Vadodara Unit'],
  [unlocked, 'Patients'],
  [{ kind: 'startup_error', path: 'C:/ClinicData/clinic.db', code: 'E1' }, 'icmed could not open its records'],
])('session $kind shows its own screen', async (state, heading) => {
  expect((await start(answering(state))).get('h1').text()).toBe(heading)
})

const banners = (app: Awaited<ReturnType<typeof start>>) =>
  app.findAll('.notice[role="status"]').map((b) => b.text())

test('a pushed session change updates the screen and the notice', async () => {
  const adapter = new MemoryAdapter()
  const app = await start(adapter)
  adapter.emit(unlocked)
  await flushPromises()
  expect(app.get('h1').text()).toBe('Patients')
  expect(app.find('.notice[role="status"]').exists()).toBe(false)
  adapter.emit({ ...unlocked, notice: 'password_changed' })
  await flushPromises()
  expect(banners(app)).toEqual([
    'Not syncing: the password for this unit has changed. Select Enter password and type the new one.',
  ])
})

test('a recovery session shows its notice', async () => {
  const app = await start(answering({ ...unlocked, notice: 'recovery_session' }))
  expect(banners(app)).toEqual([
    'Not syncing: this session was opened with the recovery code. Select Enter password to send changes.',
  ])
})

test('Home shows the unit, the heading and New patient', async () => {
  const app = await start(answering(unlocked))
  expect(app.get('header .unit').text()).toBe('Vasna Unit')
  expect(app.get('header').text()).toContain('Synced · just now')
  expect(app.get('h1').text()).toBe('Patients')
  expect(app.findAll('button').map((b) => b.text())).toContain('New patient')
})

test('the start-up error shows path and code, and its button closes the app', async () => {
  const adapter = new MemoryAdapter()
  const close = vi.spyOn(adapter, 'closeApp')
  const app = await start(answering({ kind: 'startup_error', path: 'C:/ClinicData/clinic.db', code: 'E1' }, adapter))
  expect(app.text()).toContain(
    'Close the app and open it again. If this keeps happening, contact the developer. Do not delete any files.',
  )
  expect(app.text()).toContain('C:/ClinicData/clinic.db')
  expect(app.text()).toContain('E1')
  expect(app.get('button').text()).toBe('Close app')
  await app.get('button').trigger('click')
  expect(close).toHaveBeenCalledOnce()
})

test('a failed getSession shows the start-up error with code internal', async () => {
  const app = await start(new MemoryAdapter({ errors: { getSession: new AdapterError('internal') } }))
  expect(app.get('h1').text()).toBe('icmed could not open its records')
  expect(app.text()).toContain('internal')
})

const newPatient = (app: Awaited<ReturnType<typeof start>>) =>
  app.findAll('button').find((b) => b.text() === 'New patient')!.trigger('click')

test('New patient, a name and a gender open the new case file with its code', async () => {
  const app = await start(answering(unlocked))
  await newPatient(app)
  await flushPromises()
  await app.get('input[autocomplete="off"]').setValue('Asha Patel')
  await app.get('input[type="radio"][value="female"]').setValue()
  await app.get('form').trigger('submit')
  await flushPromises()
  expect(app.get('h1').text()).toBe('Asha Patel')
  expect(app.text()).toContain('VAS-0001')
})

test('a patient route shows nothing while the session is locked', async () => {
  const adapter = new MemoryAdapter({ setupComplete: true })
  const read = vi.spyOn(adapter, 'getPatient')
  const router = createAppRouter()
  const app = await start(adapter, router)
  await router.push({ name: 'patient', params: { id: 'p1' } })
  await flushPromises()
  expect(app.text()).toBe('')
  expect(read).not.toHaveBeenCalled()
})

test('a notice that arrives leaves the open form and its typed name alone', async () => {
  const adapter = answering(unlocked)
  const app = await start(adapter)
  await newPatient(app)
  await flushPromises()
  await app.get('input[autocomplete="off"]').setValue('Asha Patel')
  adapter.emit({ ...unlocked, notice: 'password_changed' })
  await flushPromises()
  expect(app.get('h1').text()).toBe('New patient')
  expect((app.get('input[autocomplete="off"]').element as HTMLInputElement).value).toBe('Asha Patel')
})

test('the reasons show on Home, the patient form and the case file', async () => {
  const adapter = answering({ ...unlocked, notice: 'recovery_session' })
  adapter.syncStatus = { ...adapter.syncStatus, clockWrong: true }
  const app = await start(adapter)
  const both = [expect.stringContaining('recovery code'), expect.stringContaining('clock is wrong')]
  expect(banners(app)).toEqual(both)
  await newPatient(app)
  await flushPromises()
  expect(app.get('h1').text()).toBe('New patient')
  expect(banners(app)).toEqual(both)
  await app.get('input[autocomplete="off"]').setValue('Asha Patel')
  await app.get('input[type="radio"][value="female"]').setValue()
  await app.get('form').trigger('submit')
  await flushPromises()
  expect(app.get('h1').text()).toBe('Asha Patel')
  expect(banners(app)).toEqual(both)
})

test('App listens for the close request once, and stops when unmounted', async () => {
  const adapter = answering(unlocked)
  const stop = vi.fn()
  const listen = vi.spyOn(adapter, 'onCloseRequested').mockResolvedValue(stop)
  await start(adapter)
  expect(listen).toHaveBeenCalledExactlyOnceWith(mayClose)
  mounted.pop()!.unmount()
  expect(stop).toHaveBeenCalledOnce()
})

test('the app opens normally when listening for the close request fails', async () => {
  const adapter = answering(unlocked, new MemoryAdapter({ errors: { onCloseRequested: new AdapterError('internal') } }))
  expect((await start(adapter)).get('h1').text()).toBe('Patients')
})
