import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, test, vi } from 'vitest'
import { AdapterError, adapterKey, type SyncStatus } from './adapters/DataAdapter'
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
  [unlocked, 'Home'],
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
  expect(app.get('h1').text()).toBe('Home')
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
  expect(app.get('h1').text()).toBe('Home')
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
  expect(listen).toHaveBeenCalledExactlyOnceWith(expect.any(Function))
  mounted.pop()!.unmount()
  expect(stop).toHaveBeenCalledOnce()
})

test('the app opens normally when listening for the close request fails', async () => {
  const adapter = answering(unlocked, new MemoryAdapter({ errors: { onCloseRequested: new AdapterError('internal') } }))
  expect((await start(adapter)).get('h1').text()).toBe('Home')
})

// The window's X, pressed on an app whose records stand as `status` says. The test answers syncNow.
async function closing(
  status: Partial<SyncStatus>,
  state: SessionState = unlocked,
  adapter = new MemoryAdapter(),
) {
  answering(state, adapter)
  adapter.syncStatus = { ...adapter.syncStatus, ...status }
  const listen = vi.spyOn(adapter, 'onCloseRequested')
  const sends: { done(unsent: number): Promise<unknown>; fail(): Promise<unknown> }[] = []
  const sync = vi.spyOn(adapter, 'syncNow').mockImplementation(
    () =>
      new Promise((resolve, reject) => {
        sends.push({
          done: (unsent) => (resolve({ ...adapter.syncStatus, unsent }), flushPromises()),
          fail: () => (reject(new AdapterError('internal')), flushPromises()),
        })
      }),
  )
  const app = await start(adapter)
  const read = vi.spyOn(adapter, 'getSyncStatus')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const answers: boolean[] = []
  const x = async () => {
    listen.mock.calls[0]![0]().then((answer) => answers.push(answer))
    await flushPromises()
  }
  const dialogs = () => app.findAll('[role="dialog"]')
  const title = () => dialogs().map((d) => d.get('h2').text())
  const button = (label: string) => app.findAll('[role="dialog"] button').find((b) => b.text() === label)!
  const click = async (label: string) => {
    await button(label).trigger('click')
    await flushPromises()
  }
  const wait = async (ms: number) => {
    await vi.advanceTimersByTimeAsync(ms)
    await flushPromises()
  }
  return { app, adapter, sync, read, sends, answers, x, dialogs, title, button, click, wait }
}

const BODY = 'Your changes are saved on this PC. They stay here until they are sent.'

test('with nothing unsent the window closes at once, without a question or a send', async () => {
  const page = await closing({ unsent: 0 })
  await page.x()
  expect(page.answers).toEqual([true])
  expect(page.dialogs()).toHaveLength(0)
  expect(page.sync).not.toHaveBeenCalled()
})

test.each<[SyncStatus['state'], number, string]>([
  ['synced', 1, 'Sending 1 change…'],
  ['syncing', 3, 'Sending 3 changes…'],
  ['notSyncing', 1, 'Sending 1 change…'],
])('%s with %i unsent sends first, and closes when all are sent', async (state, unsent, sending) => {
  const page = await closing({ state, unsent })
  await page.x()
  expect(page.title()).toEqual([sending])
  expect(page.sync).toHaveBeenCalledOnce()
  expect(page.answers).toEqual([])
  await page.sends[0]!.done(0)
  expect(page.dialogs()).toHaveLength(0)
  expect(page.answers).toEqual([true])
})

test.each<[string, number, string]>([
  ['the cycle ends with rows left', 1, '1 change not sent. Close anyway?'],
  ['the send fails', 3, '3 changes not sent. Close anyway?'],
  ['5 seconds pass', 3, '3 changes not sent. Close anyway?'],
])('when %s, the same dialog asks about %i', async (how, left, asks) => {
  const page = await closing({ unsent: 2 })
  await page.x()
  const dialog = page.dialogs()[0]!.element
  page.adapter.syncStatus = { ...page.adapter.syncStatus, unsent: left }
  if (how === 'the cycle ends with rows left') await page.sends[0]!.done(left)
  else if (how === 'the send fails') await page.sends[0]!.fail()
  else {
    await page.wait(4999)
    expect(page.title()).toEqual(['Sending 2 changes…'])
    await page.wait(1)
  }
  expect(page.title()).toEqual([asks])
  expect(page.dialogs()[0]!.element).toBe(dialog)
  expect(page.answers).toEqual([])
})

test.each([
  ['sends everything', [true], 0],
  ['fails', [], 1],
])('offline asks at once and still tries: when it %s', async (how, answers, dialogs) => {
  const page = await closing({ state: 'offline', unsent: 2 })
  await page.x()
  expect(page.title()).toEqual(['2 changes not sent. Close anyway?'])
  expect(page.sync).toHaveBeenCalledOnce()
  if (how === 'fails') await page.sends[0]!.fail()
  else await page.sends[0]!.done(0)
  expect(page.dialogs()).toHaveLength(dialogs)
  expect(page.answers).toEqual(answers)
})

test.each(['recovery_session', 'password_changed'] as const)(
  'a session with %s asks at once and sends nothing',
  async (notice) => {
    const page = await closing({ state: 'notSyncing', unsent: 2 }, { ...unlocked, notice })
    await page.x()
    expect(page.title()).toEqual(['2 changes not sent. Close anyway?'])
    await page.wait(10_000)
    expect(page.sync).not.toHaveBeenCalled()
    expect(page.answers).toEqual([])
  },
)

test('everything sent after the 5 seconds closes the window while the question is open', async () => {
  const page = await closing({ unsent: 2 })
  await page.x()
  await page.wait(5000)
  expect(page.title()).toEqual(['2 changes not sent. Close anyway?'])
  await page.sends[0]!.done(0)
  expect(page.dialogs()).toHaveLength(0)
  expect(page.answers).toEqual([true])
})

test('once answered, a late result changes nothing, not even the next question', async () => {
  const page = await closing({ unsent: 2 })
  await page.x()
  await page.click('Keep open')
  await page.sends[0]!.done(0)
  await page.wait(5000)
  expect(page.answers).toEqual([false])
  expect(page.dialogs()).toHaveLength(0)

  await page.x()
  await page.click('Keep open')
  await page.x()
  await page.sends[1]!.done(0)
  expect(page.title()).toEqual(['Sending 2 changes…'])
  expect(page.answers).toEqual([false, false])
})

test.each(['unsent', 'offline'])('the %s question offers Keep open first and focused', async (how) => {
  const page = await closing({ state: how === 'offline' ? 'offline' : 'synced', unsent: 1 })
  await page.x()
  const dialog = page.dialogs()[0]!
  expect(dialog.get('p').text()).toBe(BODY)
  const buttons = dialog.findAll('button')
  expect(buttons.map((b) => [b.text(), b.classes()])).toEqual([
    ['Keep open', ['secondary']],
    ['Close anyway', ['primary']],
  ])
  expect(document.activeElement).toBe(buttons[0]!.element)
})

test.each(['Keep open', 'Escape'])('%s keeps the window, gives focus back, and the next X asks again', async (how) => {
  const page = await closing({ unsent: 1 })
  const from = page.app.findAll('button').find((b) => b.text() === 'New patient')!.element
  from.focus()
  await page.x()
  if (how === 'Escape') {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
  } else await page.click(how)
  expect(page.answers).toEqual([false])
  expect(page.dialogs()).toHaveLength(0)
  expect(document.activeElement).toBe(from)
  await page.x()
  expect(page.dialogs()).toHaveLength(1)
})

test('Close anyway closes', async () => {
  const page = await closing({ unsent: 1 })
  await page.x()
  await page.click('Close anyway')
  expect(page.answers).toEqual([true])
})

test('a second X while the question is open gets the same answer, and there is one dialog', async () => {
  const page = await closing({ unsent: 1 })
  await page.x()
  await page.x()
  expect(page.dialogs()).toHaveLength(1)
  expect(page.sync).toHaveBeenCalledOnce()
  await page.click('Close anyway')
  expect(page.answers).toEqual([true, true])
})

test('when the status cannot be read, the window closes', async () => {
  const page = await closing({ unsent: 1 })
  page.read.mockRejectedValue(new AdapterError('internal'))
  await page.x()
  expect(page.answers).toEqual([true])
  expect(page.dialogs()).toHaveLength(0)
})

test.each<SessionState>([
  { kind: 'locked', clinicId: 'vasna' },
  { kind: 'setup_required' },
  { kind: 'startup_error', path: 'C:/ClinicData/clinic.db', code: 'E1' },
])('a $kind app with rows unsent closes without reading the status or asking', async (state) => {
  const page = await closing({ unsent: 3 }, state)
  await page.x()
  expect(page.answers).toEqual([true])
  expect(page.read).not.toHaveBeenCalled()
  expect(page.dialogs()).toHaveLength(0)
})

// Keep open after "Close without saving": the card stays, and must still save and still ask.
test('Keep open after closing without saving leaves a card that asks again and then saves', async () => {
  const page = await twoPatients()
  const x = vi.mocked(page.adapter.onCloseRequested).mock.calls[0]![0]
  page.adapter.syncStatus = { ...page.adapter.syncStatus, unsent: 1 }
  vi.spyOn(page.adapter, 'syncNow').mockReturnValue(new Promise(() => {}))
  const save = vi.spyOn(page.adapter, 'saveVisit').mockRejectedValue(new AdapterError('internal'))
  await page.open('12')
  await page.click('New visit')
  await page.write('mild cough')
  const answers: boolean[] = []
  const press = async () => {
    void x().then((close) => answers.push(close))
    await flushPromises()
  }
  await press()
  await page.click('Close without saving')
  await page.click('Keep open')
  expect(answers).toEqual([false])
  expect(page.box().innerHTML).toBe('mild cough')

  // Still unsaved, so the next X asks the same question again.
  await press()
  expect(page.dialog().get('h2').text()).toBe('This visit is not saved')
  await page.click('Stay on this page')
  expect(answers).toEqual([false, false])

  save.mockRestore()
  const stored = vi.spyOn(page.adapter, 'saveVisit')
  await page.click('Done')
  expect(stored).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ patientId: 'a', complain: 'mild cough' }))
})

test.each(['saves', 'fails'])('the open note is saved before anything is counted: when the save %s', async (how) => {
  const patients = [
    {
      id: 'a',
      clinicId: 'vasna' as const,
      patientCode: 'VAS-0012',
      fullName: 'Asha Patel',
      gender: 'female',
      age: null,
      ageRecordedOn: null,
      phone: null,
      address: null,
      openedDate: null,
      duplicateCode: false,
    },
  ]
  const router = createAppRouter()
  const adapter = answering(unlocked, new MemoryAdapter({ patients }))
  adapter.syncStatus = { ...adapter.syncStatus, unsent: 1 }
  const listen = vi.spyOn(adapter, 'onCloseRequested')
  const save = vi.spyOn(adapter, 'saveVisit')
  if (how === 'fails') save.mockRejectedValue(new AdapterError('internal'))
  const sync = vi.spyOn(adapter, 'syncNow')
  const app = await start(adapter, router)
  await router.push({ name: 'patient', params: { id: 'a' } })
  await flushPromises()
  const button = (label: string) => app.findAll('button').find((b) => b.text() === label)!
  await button('New visit').trigger('click')
  await flushPromises()
  const box = app.get('[role="textbox"]').element as HTMLElement
  box.innerHTML = 'mild cough'
  box.dispatchEvent(new Event('input'))
  const read = vi.spyOn(adapter, 'getSyncStatus')

  const answers: boolean[] = []
  listen.mock.calls[0]![0]().then((answer) => answers.push(answer))
  await flushPromises()
  if (how === 'fails') {
    await button('Stay on this page').trigger('click')
    await flushPromises()
    expect(answers).toEqual([false])
    expect(sync).not.toHaveBeenCalled()
    expect(app.find('[role="dialog"]').exists()).toBe(false)
  } else {
    expect(save.mock.invocationCallOrder[0]).toBeLessThan(read.mock.invocationCallOrder[0]!)
    expect(sync).toHaveBeenCalledOnce()
  }
})

// Two patients with one visit each, to go from one to the other through the search pop-up.
const person = (id: string, patientCode: string, fullName: string) => ({
  id,
  clinicId: 'vasna' as const,
  patientCode,
  fullName,
  gender: 'female',
  age: null,
  ageRecordedOn: null,
  phone: null,
  address: null,
  openedDate: '2026-12-01',
  duplicateCode: false,
})
const note = (patientId: string, complain: string) => ({
  id: `${patientId}-visit`,
  patientId,
  clinicId: 'vasna' as const,
  visitDate: '2026-12-27T05:00:00.000Z',
  complain,
  treatment: '',
  footnote: '',
})

async function twoPatients() {
  const adapter = answering(
    unlocked,
    new MemoryAdapter({
      patients: [person('a', 'VAS-0012', 'Asha Patel'), person('b', 'VAS-0013', 'Bina Shah')],
      visits: [note('a', 'cough of Asha'), note('b', 'fever of Bina')],
    }),
  )
  vi.spyOn(adapter, 'onCloseRequested')
  const router = createAppRouter()
  const app = await start(adapter, router)
  const button = (label: string) => app.findAll('button').find((b) => b.text() === label)!
  const click = async (label: string) => {
    await button(label).trigger('click')
    await flushPromises()
  }
  const dialog = () => app.find('[role="dialog"]')
  const field = () => app.get<HTMLInputElement>('[role="dialog"] input')
  const typeSearch = async (text: string) => {
    await click('Search')
    await field().setValue(text)
    await flushPromises()
  }
  const enter = async () => {
    await field().trigger('keydown', { key: 'Enter' })
    await flushPromises()
  }
  const open = async (code: string) => {
    await typeSearch(code)
    await enter()
  }
  const go = async (to: Parameters<typeof router.push>[0]) => {
    await router.push(to)
    await flushPromises()
  }
  const box = () => app.get('[role="textbox"]').element as HTMLElement
  const write = async (text: string) => {
    box().focus()
    box().innerHTML = text
    box().dispatchEvent(new Event('input'))
    await flushPromises()
  }
  const heading = () => app.get('h1').text()
  return { app, adapter, router, button, click, dialog, field, typeSearch, enter, open, go, box, write, heading }
}

test.each([
  ['home', 'main .controls > .search:last-child'],
  ['patient-new', 'header > .unit + .buttons > .search'],
  ['patient', 'header > .unit + .buttons > .search'],
])('%s has one Search, at %s, and it opens an empty field', async (name, place) => {
  const page = await twoPatients()
  await page.go({ name, params: name === 'patient' ? { id: 'a' } : {} })
  expect(page.app.findAll('.search')).toHaveLength(1)
  await page.app.get(place).trigger('click')
  await flushPromises()
  expect(page.dialog().get('h2').text()).toBe('Find a patient')
  expect(page.dialog().get('label').text()).toBe('Name, patient code or mobile number')
  expect(page.dialog().text()).toContain('12 finds Vasna patient VAS-0012.')
  expect(page.field().element.value).toBe('')
  expect(document.activeElement).toBe(page.field().element)
})

test.each(['Enter', 'click'])('a result shows name, code and last visit, and %s opens the case file', async (how) => {
  const page = await twoPatients()
  await page.typeSearch('12')
  const results = page.app.findAll('[role="dialog"] li')
  expect(results.map((li) => li.findAll('p').map((p) => p.text()))).toEqual([
    ['Asha Patel', 'VAS-0012 · Last visit 27 Dec 2026'],
  ])
  expect(page.dialog().get('[role="status"]').text()).toBe('1 patient found')
  if (how === 'Enter') await page.enter()
  else {
    await results[0]!.trigger('click')
    await flushPromises()
  }
  expect(page.dialog().exists()).toBe(false)
  expect(page.heading()).toBe('Asha Patel')
})

test('Enter before the answer opens the first result when it arrives', async () => {
  const page = await twoPatients()
  let answer!: () => void
  const real = page.adapter.searchPatients.bind(page.adapter)
  vi.spyOn(page.adapter, 'searchPatients').mockImplementation(async (text) => {
    await new Promise<void>((resolve) => (answer = resolve))
    return real(text)
  })
  await page.typeSearch('12')
  await page.enter()
  expect(page.dialog().exists()).toBe(true)
  answer()
  await flushPromises()
  expect(page.heading()).toBe('Asha Patel')
})

test('from one case file another patient opens with nothing of the first', async () => {
  const page = await twoPatients()
  await page.open('12')
  expect(page.app.text()).toContain('cough of Asha')
  await page.open('13')
  expect(page.heading()).toBe('Bina Shah')
  expect(page.app.text()).toContain('fever of Bina')
  for (const text of ['Asha', 'VAS-0012', 'cough']) expect(page.app.html()).not.toContain(text)
})

test('choosing the patient whose case file is open only closes the pop-up', async () => {
  const page = await twoPatients()
  await page.open('12')
  await page.click('New visit')
  await page.write('still typing')
  const box = page.box()
  await page.open('12')
  expect(page.dialog().exists()).toBe(false)
  expect(page.box()).toBe(box)
  expect(box.innerHTML).toBe('still typing')
})

test.each(['Escape', 'Close'])('%s closes the pop-up, which opens empty the next time', async (how) => {
  const page = await twoPatients()
  await page.typeSearch('12')
  if (how === 'Escape') {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
  } else await page.click(how)
  expect(page.dialog().exists()).toBe(false)
  await page.click('Search')
  expect(page.field().element.value).toBe('')
  expect(page.app.findAll('[role="dialog"] li')).toHaveLength(0)
})

test('the pop-up goes when the session is locked, and does not come back', async () => {
  const page = await twoPatients()
  await page.typeSearch('12')
  page.adapter.emit({ kind: 'locked', clinicId: 'vasna' })
  await flushPromises()
  expect(page.dialog().exists()).toBe(false)
  page.adapter.emit(unlocked)
  await flushPromises()
  expect(page.dialog().exists()).toBe(false)
})

test('no match says so', async () => {
  const page = await twoPatients()
  await page.typeSearch('99')
  expect(page.dialog().text()).toContain('No patient found. Check the spelling or the number.')
})

test('a failed search says so and keeps the text', async () => {
  const page = await twoPatients()
  vi.spyOn(page.adapter, 'searchPatients').mockRejectedValue(new AdapterError('internal'))
  await page.typeSearch('12')
  expect(page.dialog().get('[role="alert"]').text()).toBe('Could not search. Try again.')
  expect(page.field().element.value).toBe('12')
})

test('the window X closes the pop-up, so a failed save asks in view', async () => {
  const page = await twoPatients()
  const listen = vi.mocked(page.adapter.onCloseRequested)
  vi.spyOn(page.adapter, 'saveVisit').mockRejectedValue(new AdapterError('internal'))
  await page.open('12')
  await page.click('New visit')
  await page.write('mild cough')
  await page.click('Search')
  void listen.mock.calls[0]![0]()
  await flushPromises()
  expect(page.app.findAll('[role="dialog"] h2').map((h) => h.text())).toEqual(['This visit is not saved'])
})

// Leaving through the pop-up keeps the protections of leaving any other way.
test('a note typed and not yet saved is stored for its patient before the next one shows', async () => {
  const page = await twoPatients()
  await page.open('12')
  const save = vi.spyOn(page.adapter, 'saveVisit')
  const read = vi.spyOn(page.adapter, 'getPatient')
  await page.click('New visit')
  await page.write('mild cough')
  await page.open('13')
  expect(save).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ patientId: 'a', complain: 'mild cough' }))
  const readB = read.mock.calls.findIndex(([id]) => id === 'b')
  expect(save.mock.invocationCallOrder[0]).toBeLessThan(read.mock.invocationCallOrder[readB]!)
  expect(page.heading()).toBe('Bina Shah')
  expect(page.app.html()).not.toContain('mild cough')
})

test.each(['Stay on this page', 'Leave without saving'])(
  'with a failing save, another patient asks first: %s',
  async (answer) => {
    const page = await twoPatients()
    await page.open('12')
    vi.spyOn(page.adapter, 'saveVisit').mockRejectedValue(new AdapterError('internal'))
    await page.click('New visit')
    await page.write('mild cough')
    const box = page.box()
    await page.open('13')
    expect(page.dialog().get('h2').text()).toBe('This visit is not saved')
    expect(page.heading()).toBe('Asha Patel')
    await page.click(answer)
    expect(page.dialog().exists()).toBe(false)
    if (answer === 'Stay on this page') {
      expect(page.heading()).toBe('Asha Patel')
      expect(page.box().innerHTML).toBe('mild cough')
      expect(document.activeElement).toBe(box)
    } else {
      expect(page.heading()).toBe('Bina Shah')
      expect(page.app.html()).not.toContain('mild cough')
    }
  },
)

const formValues = (app: Awaited<ReturnType<typeof start>>) =>
  app.findAll<HTMLInputElement>('form input, form textarea').map((i) => [i.element.value, i.element.checked])

test.each(['patient-new', 'patient-edit'])('%s with changes asks before the chosen patient opens', async (name) => {
  const page = await twoPatients()
  await page.go({ name, params: name === 'patient-edit' ? { id: 'a' } : {} })
  await page.app.get('form input[autocomplete="off"]').setValue('Changed Name')
  await page.app.get('form textarea').setValue('1 Test Road')
  const typed = formValues(page.app)
  await page.open('13')
  expect(page.dialog().get('h2').text()).toBe('Discard what you typed?')
  await page.click('Keep editing')
  expect(formValues(page.app)).toEqual(typed)
  await page.open('13')
  await page.click('Discard')
  expect(page.heading()).toBe('Bina Shah')
})

test.each(['patient-new', 'patient-edit'])('%s without changes asks nothing', async (name) => {
  const page = await twoPatients()
  await page.go({ name, params: name === 'patient-edit' ? { id: 'a' } : {} })
  await page.open('13')
  expect(page.dialog().exists()).toBe(false)
  expect(page.heading()).toBe('Bina Shah')
})

test('the edit form of one patient asks before that of another replaces it', async () => {
  const page = await twoPatients()
  await page.go({ name: 'patient-edit', params: { id: 'a' } })
  await page.app.get('form input[autocomplete="off"]').setValue('Changed Name')
  // Not awaited: the navigation waits for the answer.
  void page.router.push({ name: 'patient-edit', params: { id: 'b' } })
  await flushPromises()
  expect(page.dialog().get('h2').text()).toBe('Discard what you typed?')
  await page.click('Discard')
  expect(page.app.get<HTMLInputElement>('form input[autocomplete="off"]').element.value).toBe('Bina Shah')
})

test('an untouched new visit card stores nothing when another patient opens', async () => {
  const page = await twoPatients()
  await page.open('12')
  const save = vi.spyOn(page.adapter, 'saveVisit')
  await page.click('New visit')
  await page.open('13')
  expect(page.heading()).toBe('Bina Shah')
  expect(save).not.toHaveBeenCalled()
})

test('a visit written after going to another patient is stored for that patient only', async () => {
  const page = await twoPatients()
  await page.open('12')
  await page.open('13')
  const save = vi.spyOn(page.adapter, 'saveVisit')
  await page.click('New visit')
  await page.write('rash')
  await page.click('Done')
  expect(save.mock.calls.map(([input]) => [input.patientId, input.complain])).toEqual([['b', 'rash']])
})

// WR-02: the window X asks before it drops a filled-in patient form, as Back does.
test.each(['patient-new', 'patient-edit'])('the window X on a changed %s form asks first', async (name) => {
  const page = await twoPatients()
  const x = vi.mocked(page.adapter.onCloseRequested).mock.calls[0]![0]
  await page.go({ name, params: name === 'patient-edit' ? { id: 'a' } : {} })
  await page.app.get('form input[autocomplete="off"]').setValue('Changed Name')
  const answers: boolean[] = []
  const press = async () => {
    void x().then((close) => answers.push(close))
    await flushPromises()
  }
  await press()
  expect(page.dialog().get('h2').text()).toBe('Discard what you typed?')
  await page.click('Keep editing')
  expect(answers).toEqual([false])
  expect(page.app.get<HTMLInputElement>('form input[autocomplete="off"]').element.value).toBe('Changed Name')
  await press()
  await page.click('Discard')
  expect(answers).toEqual([false, true])
})

test('the window X on an untouched patient form closes without asking', async () => {
  const page = await twoPatients()
  await page.go({ name: 'patient-new' })
  await expect(vi.mocked(page.adapter.onCloseRequested).mock.calls[0]![0]()).resolves.toBe(true)
  expect(page.dialog().exists()).toBe(false)
})

// A question left unanswered would make every later X wait for ever.
test('a save that finishes while the X question is open keeps the window, and X works again', async () => {
  const page = await twoPatients()
  const x = vi.mocked(page.adapter.onCloseRequested).mock.calls[0]![0]
  await page.go({ name: 'patient-edit', params: { id: 'a' } })
  await page.app.get('form input[autocomplete="off"]').setValue('Changed Name')
  let save!: () => void
  vi.spyOn(page.adapter, 'updatePatient').mockImplementation(() => new Promise<void>((resolve) => (save = resolve)))
  await page.app.get('form').trigger('submit')
  await flushPromises()
  const answers: boolean[] = []
  void x().then((close) => answers.push(close))
  await flushPromises()
  save()
  await flushPromises()
  expect(answers).toEqual([false])
  await expect(x()).resolves.toBe(true)
})

test('after a reset, Home starts on the unit the PC is then set up as', async () => {
  const adapter = answering(unlocked)
  const app = await start(adapter)
  // A unit chosen in the filter is kept until the app closes, but not past a reset.
  await app.get('input[type="radio"][value="all"]').setValue()
  await flushPromises()
  adapter.emit({ kind: 'setup_required' })
  await flushPromises()
  adapter.emit({ kind: 'unlocked', clinicId: 'vadodara', notice: null })
  await flushPromises()
  expect(app.get<HTMLInputElement>('input[type="radio"]:checked').element.value).toBe('vadodara')
})

test('a tab press does not keep the unit over the one that is logged in next', async () => {
  const adapter = answering(unlocked)
  const app = await start(adapter)
  await app.findAll('nav button').find((b) => b.text() === 'All case files')!.trigger('click')
  await flushPromises()
  adapter.emit({ kind: 'locked', clinicId: 'vadodara' })
  await flushPromises()
  adapter.emit({ kind: 'unlocked', clinicId: 'vadodara', notice: null })
  await flushPromises()
  expect(app.get<HTMLInputElement>('input[type="radio"]:checked').element.value).toBe('vadodara')
})

test('choosing the case file that could not be opened reads it again', async () => {
  const page = await twoPatients()
  vi.spyOn(page.adapter, 'getPatient').mockRejectedValueOnce(new AdapterError('internal'))
  await page.open('12')
  expect(page.heading()).toBe('This case file could not be opened.')
  await page.open('12')
  expect(page.heading()).toBe('Asha Patel')
  expect(document.activeElement).toBe(page.app.get('h1').element)
  expect(page.app.text()).toContain('cough of Asha')
})

test('the window X on an open Leave question renames its button to what it will now do', async () => {
  const page = await twoPatients()
  const x = vi.mocked(page.adapter.onCloseRequested).mock.calls[0]![0]
  vi.spyOn(page.adapter, 'saveVisit').mockRejectedValue(new AdapterError('internal'))
  await page.open('12')
  await page.click('New visit')
  await page.write('mild cough')
  await page.open('13')
  expect(page.button('Leave without saving')).toBeDefined()
  void x()
  await flushPromises()
  expect(page.button('Leave without saving')).toBeUndefined()
  expect(page.button('Close without saving')).toBeDefined()
})

