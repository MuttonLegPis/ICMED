import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, test, vi } from 'vitest'
import { AdapterError, adapterKey } from './adapters/DataAdapter'
import { MemoryAdapter } from './adapters/memory'
import App from './App.vue'
import { createAppRouter } from './router'
import type { SessionState } from './types/session'

const mounted: { unmount(): void }[] = []

afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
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
  [unlocked, "Today's visits"],
  [{ kind: 'startup_error', path: 'C:/ClinicData/clinic.db', code: 'E1' }, 'icmed could not open its records'],
])('session $kind shows its own screen', async (state, heading) => {
  expect((await start(answering(state))).get('h1').text()).toBe(heading)
})

test('a pushed session change updates the screen and the notice', async () => {
  const adapter = new MemoryAdapter()
  const app = await start(adapter)
  adapter.emit(unlocked)
  await flushPromises()
  expect(app.get('h1').text()).toBe("Today's visits")
  expect(app.find('[role="status"]').exists()).toBe(false)
  adapter.emit({ ...unlocked, notice: 'password_changed' })
  await flushPromises()
  expect(app.get('[role="status"]').text()).toBe(
    'The password for this unit has changed. Next time you open the app, log in with the new password.',
  )
})

test('a recovery session shows its notice', async () => {
  const app = await start(answering({ ...unlocked, notice: 'recovery_session' }))
  expect(app.get('[role="status"]').text()).toBe(
    'Opened with the recovery code. Changes stay on this PC until you next log in with the password.',
  )
})

function atTime(iso: string) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.setSystemTime(new Date(iso))
}

test('Home shows the unit, the IST date and the empty state', async () => {
  atTime('2026-12-27T06:00:00Z')
  const app = await start(answering(unlocked))
  expect(app.get('header').text()).toBe('Vasna Unit')
  expect(app.get('h1').text()).toBe("Today's visits")
  expect(app.text()).toContain('Sunday, 27 December 2026')
  expect(app.get('h2').text()).toBe('No visits today')
  expect(app.text()).toContain(
    'Visits written today at Vasna will be listed here. Adding patients and visits is not available in this version yet.',
  )
  expect(app.findAll('button, input, a').map((c) => c.text())).toEqual(['New patient'])
})

test('Home moves to the next date when IST midnight passes', async () => {
  atTime('2026-12-27T18:29:59Z')
  const app = await start(answering(unlocked))
  expect(app.text()).toContain('Sunday, 27 December 2026')
  await vi.advanceTimersByTimeAsync(1000)
  expect(app.text()).toContain('Monday, 28 December 2026')
})

test('Home rechecks the date when the window becomes visible, and stops its timer', async () => {
  atTime('2026-12-27T06:00:00Z')
  const app = await start(answering(unlocked))
  // A sleeping PC: the clock moves, the timer does not fire.
  vi.setSystemTime(new Date('2026-12-29T06:00:00Z'))
  document.dispatchEvent(new Event('visibilitychange'))
  await flushPromises()
  expect(app.text()).toContain('Tuesday, 29 December 2026')
  mounted.splice(0).forEach((w) => w.unmount())
  // jsdom queues timers of its own (focus, and a 16 ms frame when the focused heading leaves, unless
  // one is already pending in real time). Run those; the midnight timer is hours away.
  vi.advanceTimersByTime(1000)
  expect(vi.getTimerCount()).toBe(0)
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
