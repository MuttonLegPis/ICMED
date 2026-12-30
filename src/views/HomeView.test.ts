import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RouterView } from 'vue-router'
import { AdapterError, adapterKey, type Patient } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import { takeReturnPoint } from '../home-state'
import { createAppRouter } from '../router'
import { useSession } from '../session'
import { useSyncStatus } from '../sync-status'

const { setSession } = useSession()
const { setStatus } = useSyncStatus()
const mounted: { unmount(): void }[] = []

// Like the real observer: it answers once after each observe, and again when visibility changes.
let inView = false
let observer: FakeObserver
class FakeObserver {
  target?: Element
  constructor(private callback: (entries: { isIntersecting: boolean }[]) => void) {
    observer = this
  }
  observe(target: Element) {
    this.target = target
    this.report()
  }
  disconnect() {
    this.target = undefined
  }
  report() {
    queueMicrotask(() => this.target && this.callback([{ isIntersecting: inView }]))
  }
}
async function scrollToEnd() {
  inView = true
  observer.report()
  // The rows that arrive push the end out of view again.
  await Promise.resolve()
  inView = false
  await flushPromises()
}
const scrolledTo = (y: number) => Object.defineProperty(window, 'scrollY', { value: y, configurable: true })

beforeEach(() => {
  takeReturnPoint()
  setStatus(null)
  scrolledTo(0)
  setSession({ kind: 'unlocked', clinicId: 'vasna', notice: null })
  inView = false
  vi.stubGlobal('IntersectionObserver', FakeObserver)
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const patient = (changes: Partial<Patient> = {}): Patient => ({
  id: 'a',
  clinicId: 'vasna',
  patientCode: 'VAS-0012',
  fullName: 'Asha Patel',
  gender: 'female',
  age: 40,
  ageRecordedOn: null,
  phone: null,
  address: null,
  openedDate: '2026-12-28',
  duplicateCode: false,
  ...changes,
})

/** "Patient n" has code n, so the newest is listed first. */
const many = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    patient({ id: `p${i + 1}`, patientCode: `VAS-${String(i + 1).padStart(4, '0')}`, fullName: `Patient ${i + 1}` }),
  )

const withPatients = (...patients: Patient[]) => new MemoryAdapter({ patients })

async function open(adapter = new MemoryAdapter()) {
  const list = vi.spyOn(adapter, 'listRecentPatients')
  const router = createAppRouter()
  await router.push('/home')
  const view = mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  await flushPromises()
  return { view, router, adapter, list }
}

type View = Awaited<ReturnType<typeof open>>['view']

const button = (view: View, label: string) => view.findAll('button').find((b) => b.text() === label)!
const rows = (view: View) => view.findAll('tbody tr')
const NOT_LOADED = 'Could not load patients.'

test('Home shows Patients, New patient and the recent table', async () => {
  const { view } = await open(withPatients(patient(), patient({ id: 'b', patientCode: 'VAS-0013', age: null })))
  expect(view.get('h1').text()).toBe('Patients')
  expect(button(view, 'New patient').exists()).toBe(true)
  expect(view.get('h2').text()).toBe('Recent patients')
  expect(view.text()).toContain('Registered at Vasna, newest first')
  expect(view.findAll('th').map((h) => h.text())).toEqual(['Code', 'Name', 'Age', 'Gender'])
  expect(rows(view).map((row) => row.findAll('td').map((cell) => cell.text()))).toEqual([
    ['VAS-0013', 'Asha Patel', '', 'Female'],
    ['VAS-0012', 'Asha Patel', '40 yrs', 'Female'],
  ])
})

test('neither the table nor the empty state shows before the answer', async () => {
  const adapter = new MemoryAdapter()
  let answer!: (patients: Patient[]) => void
  const { view } = await (async () => {
    vi.spyOn(adapter, 'listRecentPatients').mockReturnValue(new Promise((resolve) => (answer = resolve)))
    return open(adapter)
  })()
  expect(view.find('table').exists()).toBe(false)
  expect(view.text()).not.toContain('No patients yet')
  answer([])
  await flushPromises()
  expect(view.text()).toContain('No patients yet')
})

test('with no patients the empty state names the unit, and New patient stays', async () => {
  const { view } = await open()
  expect(view.find('table').exists()).toBe(false)
  expect(view.text()).toContain('No patients yet')
  expect(view.text()).toContain(
    'Patients registered at Vasna will be listed here. Select New patient to add the first one.',
  )
  expect(view.findAll('h2').map((h) => h.text())).toEqual(['Recent patients', 'No patients yet'])
  expect(button(view, 'New patient').exists()).toBe(true)
})

test.each([
  ['the name', 'tbody button'],
  ['the row', 'tbody tr'],
])('a click on %s opens that case file once', async (_, selector) => {
  const { view, router } = await open(withPatients(patient()))
  const push = vi.spyOn(router, 'push')
  // Enter on a native button is a click, so the name needs no key handler of its own.
  await view.get(selector).trigger('click')
  await flushPromises()
  expect(push.mock.calls).toEqual([[{ name: 'patient', params: { id: 'a' } }]])
  expect(view.get('h1').text()).toBe('Asha Patel')
})

test('the next 50 load when the end scrolls into view, until a short page', async () => {
  const { view, list } = await open(withPatients(...many(60)))
  expect(rows(view)).toHaveLength(50)
  await scrollToEnd()
  expect(rows(view)).toHaveLength(60)
  await scrollToEnd()
  expect(list.mock.calls).toEqual([[0, 50], [50, 50]])
})

test('two signals during one load ask once', async () => {
  const { list } = await open(withPatients(...many(60)))
  list.mockReturnValue(new Promise(() => {}))
  await scrollToEnd()
  await scrollToEnd()
  expect(list).toHaveBeenCalledTimes(2)
})

test('while the end stays in view the pages keep loading', async () => {
  inView = true
  const { view, list } = await open(withPatients(...many(120)))
  expect(rows(view)).toHaveLength(120)
  expect(list.mock.calls).toEqual([[0, 50], [50, 50], [100, 50]])
})

test('a failed first load can be tried again', async () => {
  const adapter = withPatients(patient())
  vi.spyOn(adapter, 'listRecentPatients').mockRejectedValueOnce(new AdapterError('internal'))
  const { view } = await open(adapter)
  expect(view.get('[role="alert"]').text()).toBe(NOT_LOADED)
  expect(view.find('table').exists()).toBe(false)
  expect(view.text()).not.toContain('No patients yet')
  await tryAgain(view)
  expect(rows(view)).toHaveLength(1)
  expect(view.text()).not.toContain(NOT_LOADED)
  expect(document.activeElement).toBe(lookupField(view).element)
})

test('a failed later page keeps the rows and waits to be asked', async () => {
  const { view, list } = await open(withPatients(...many(60)))
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await scrollToEnd()
  await scrollToEnd()
  expect(rows(view)).toHaveLength(50)
  expect(list).toHaveBeenCalledTimes(2)
  expect(view.get('table ~ div [role="alert"]').text()).toBe(NOT_LOADED)
  await tryAgain(view)
  expect(rows(view)).toHaveLength(60)
  expect(nameIn(view, 50).text()).toBe('Patient 10')
  expect(document.activeElement).toBe(nameIn(view, 50).element)
})

test('a retry that finds no more rows leaves focus on the last one', async () => {
  const { view, list } = await open(withPatients(...many(50)))
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await scrollToEnd()
  await tryAgain(view)
  expect(rows(view)).toHaveLength(50)
  expect(document.activeElement).toBe(nameIn(view, 49).element)
})

test.each([
  ['the first load', 0],
  ['a later page', 60],
])('a retry of %s that fails again leaves focus on Try again', async (_, count) => {
  const adapter = withPatients(...many(count))
  const list = vi.spyOn(adapter, 'listRecentPatients')
  if (!count) list.mockRejectedValueOnce(new AdapterError('internal'))
  const { view } = await open(adapter)
  if (count) {
    list.mockRejectedValueOnce(new AdapterError('internal'))
    await scrollToEnd()
  }
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await tryAgain(view)
  expect(view.get('[role="alert"]').text()).toBe(NOT_LOADED)
  expect(document.activeElement).toBe(button(view, 'Try again').element)
})

// Focused first: a scripted click does not move focus, and the field's autofocus would pass the test.
async function tryAgain(view: View) {
  const again = button(view, 'Try again')
  again.element.focus()
  await again.trigger('click')
  await flushPromises()
}

const LABEL = 'Find by patient code'
const NOT_A_CODE = 'Enter a patient code, for example VAS-12 or 12.'

function lookupField(view: View) {
  const label = view.findAll('label').find((l) => l.text() === LABEL)
  expect(label, `a field labelled ${LABEL}`).toBeDefined()
  const id = label!.attributes('for')
  return view.get<HTMLInputElement>(`[id="${id}"]`)
}
/** What is written under the field and read with it. */
const described = (view: View) =>
  lookupField(view)
    .attributes('aria-describedby')!
    .split(' ')
    .map((id) => view.get(`[id="${id}"]`).text())
async function lookUp(view: View, text: string) {
  await lookupField(view).setValue(text)
  await view.get('form').trigger('submit')
  await flushPromises()
}
const twins = () => [
  patient({ duplicateCode: true }),
  patient({ id: 'b', fullName: 'Bharat Shah', duplicateCode: true }),
]

test('the lookup field has focus when Home opens, and says what to type', async () => {
  const { view } = await open(withPatients(patient()))
  expect(document.activeElement).toBe(lookupField(view).element)
  expect(lookupField(view).attributes('autocomplete')).toBe('off')
  expect(described(view)).toEqual(['For example VAS-12, or 12 for a Vasna patient.'])
})

test('Open file opens the one patient with the code, and so does Enter', async () => {
  for (const act of [
    (view: View) => button(view, 'Open file').trigger('click'),
    // Enter in the field submits the form, which has a submit button.
    (view: View) => view.get('form').trigger('submit'),
  ]) {
    const { view, router } = await open(withPatients(patient()))
    expect(button(view, 'Open file').attributes('type')).toBe('submit')
    await lookupField(view).setValue('12')
    expect(router.currentRoute.value.name).toBe('home') // not while typing
    await act(view)
    await flushPromises()
    expect(router.currentRoute.value.params.id).toBe('a')
    expect(view.get('h1').text()).toBe('Asha Patel')
  }
})

test.each([
  ['', NOT_A_CODE],
  ['Asha', NOT_A_CODE],
  ['99', 'No patient has the code VAS-0099. Check the number and try again.'],
])('looking up "%s" explains itself under the field', async (text, message) => {
  const { view } = await open(withPatients(patient()))
  await button(view, 'Open file').element.focus()
  await lookUp(view, text)
  expect(described(view)).toContain(message)
  expect(view.get('[role="alert"]').text()).toBe(message)
  expect(lookupField(view).element.value).toBe(text)
  expect(document.activeElement).toBe(lookupField(view).element)
  expect(view.findAll('table')).toHaveLength(1)
})

test('a search that fails says so and keeps the text', async () => {
  const { view } = await open(
    new MemoryAdapter({ patients: [patient()], errors: { findPatientByCode: new AdapterError('internal') } }),
  )
  await button(view, 'Open file').element.focus()
  await lookUp(view, '12')
  expect(described(view)).toContain('Could not search. Try again.')
  expect(view.get('[role="alert"]').text()).toBe('Could not search. Try again.')
  expect(lookupField(view).element.value).toBe('12')
  expect(document.activeElement).toBe(lookupField(view).element)
})

test('a code that two patients have lists both, until the field is edited', async () => {
  const { view, router } = await open(withPatients(...twins()))
  await lookUp(view, 'vas 12')
  const [matches, recent] = view.findAll('table')
  expect(recent).toBeDefined()
  const found = matches.findAll('tbody tr')
  expect(found).toHaveLength(2)
  expect(found.every((row) => row.text().includes('Duplicate code'))).toBe(true)
  expect(document.activeElement).toBe(lookupField(view).element)

  await lookupField(view).setValue('vas 1')
  expect(view.findAll('table')).toHaveLength(1)

  await lookUp(view, '12')
  await view.findAll('table')[0].findAll('button')[1].trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.params.id).toBe('b')
})

test('typing removes the error', async () => {
  const { view } = await open(withPatients(patient()))
  await lookUp(view, 'Asha')
  await lookupField(view).setValue('Ash')
  expect(view.text()).not.toContain(NOT_A_CODE)
  expect(lookupField(view).attributes('aria-invalid')).toBeUndefined()
})

test('an answer for text that has since changed is ignored', async () => {
  const adapter = withPatients(patient())
  let answer!: (found: { code: string; patients: Patient[] }) => void
  vi.spyOn(adapter, 'findPatientByCode').mockReturnValue(new Promise((resolve) => (answer = resolve)))
  const { view, router } = await open(adapter)
  await lookUp(view, '12')
  await lookupField(view).setValue('123')
  answer({ code: 'VAS-0012', patients: [patient()] })
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('home')
  expect(view.text()).not.toContain('No patient has')
})

async function click(view: View, label: string) {
  await button(view, label).trigger('click')
  await flushPromises()
}
async function openRow(view: View, index: number) {
  await rows(view)[index].get('button').trigger('click')
  await flushPromises()
}
const nameIn = (view: View, index: number) => rows(view)[index].get('button')
const startsAtTopOnTheField = (view: View, scroll: { mock: { calls: unknown[][] } }) => {
  expect(scroll.mock.calls.at(-1)).toEqual([0, 0])
  expect(lookupField(view).element.value).toBe('')
  expect(document.activeElement).toBe(lookupField(view).element)
}

test('Back returns to the same rows, scroll position and patient', async () => {
  const { view, router, list } = await open(withPatients(...many(120)))
  const scroll = vi.spyOn(window, 'scrollTo')
  await scrollToEnd()
  const before = rows(view).map((row) => row.text())
  expect(before).toHaveLength(100)
  scrolledTo(1200)
  await openRow(view, 69)
  expect(router.currentRoute.value.name).toBe('patient')
  // A case file does not open part way down.
  expect(scroll.mock.calls.at(-1)).toEqual([0, 0])

  scrolledTo(0)
  list.mockClear()
  await click(view, 'Back to patients')
  expect(list.mock.calls).toEqual([[0, 100]])
  expect(rows(view).map((row) => row.text())).toEqual(before)
  expect(scroll.mock.calls.at(-1)).toEqual([0, 1200])
  expect(nameIn(view, 69).text()).toBe('Patient 51')
  expect(document.activeElement).toBe(nameIn(view, 69).element)

  await scrollToEnd()
  expect(rows(view)).toHaveLength(120)
  expect(list.mock.calls).toEqual([[0, 100], [100, 50]])
})

test('the rows reloaded on return are fresh', async () => {
  const { view, adapter } = await open(withPatients(patient()))
  await openRow(view, 0)
  adapter.saved.patients[0].fullName = 'Asha Shah'
  await click(view, 'Back to patients')
  expect(nameIn(view, 0).text()).toBe('Asha Shah')
  expect(document.activeElement).toBe(nameIn(view, 0).element)
})

test('the position is used once', async () => {
  const { view, list } = await open(withPatients(...many(3)))
  const scroll = vi.spyOn(window, 'scrollTo')
  scrolledTo(300)
  await openRow(view, 1)
  await click(view, 'Back to patients')
  await click(view, 'New patient')
  await click(view, 'Back to patients')
  startsAtTopOnTheField(view, scroll)
  expect(list.mock.lastCall).toEqual([0, 50])
})

test('after a lookup, Home starts at the top with the field empty', async () => {
  const { view } = await open(withPatients(...many(20)))
  const scroll = vi.spyOn(window, 'scrollTo')
  scrolledTo(300)
  await lookUp(view, '12')
  await click(view, 'Back to patients')
  startsAtTopOnTheField(view, scroll)
})

test('after a registration, Home starts at the top with the new patient first', async () => {
  const { view } = await open(withPatients(...many(3)))
  const scroll = vi.spyOn(window, 'scrollTo')
  await click(view, 'New patient')
  await view.get('input[autocomplete="off"]').setValue('New Person')
  await view.get('input[type="radio"][value="female"]').setValue()
  await view.get('form').trigger('submit')
  await flushPromises()
  await click(view, 'Back to patients')
  expect(nameIn(view, 0).text()).toBe('New Person')
  startsAtTopOnTheField(view, scroll)
})

test('a failed reload on return says so and leaves focus on the field', async () => {
  const { view, list } = await open(withPatients(patient()))
  await openRow(view, 0)
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await click(view, 'Back to patients')
  expect(view.get('[role="alert"]').text()).toBe(NOT_LOADED)
  expect(button(view, 'Try again').exists()).toBe(true)
  expect(document.activeElement).toBe(lookupField(view).element)
})

/** Records from the other unit were stored: the header reads a higher revision. */
async function arrive(adapter: MemoryAdapter) {
  adapter.syncStatus = { ...adapter.syncStatus, revision: adapter.syncStatus.revision + 1 }
  setStatus(adapter.syncStatus)
  await flushPromises()
}

const notice = (view: View) => view.find('.recent [role="status"]')
const names = (view: View) => rows(view).map((_, i) => nameIn(view, i).text())
const newcomer = (code: number) =>
  patient({ id: `p${code}`, patientCode: `VAS-${String(code).padStart(4, '0')}`, fullName: `Patient ${code}` })

test('a name changed at the other unit shows the notice by the heading; the table waits for Refresh', async () => {
  const { view, adapter } = await open(withPatients(patient()))
  expect(notice(view).exists()).toBe(false)
  adapter.saved.patients[0].fullName = 'Asha Shah'
  await arrive(adapter)
  expect(notice(view).text()).toContain('Changes from the other unit')
  expect(notice(view).get('button').text()).toBe('Refresh')
  expect(notice(view).element.previousElementSibling?.querySelector('h2')?.textContent).toBe('Recent patients')
  expect(names(view)).toEqual(['Asha Patel'])
})

test.each([0, 3, 50])('a patient added to a list of %i shows the notice', async (count) => {
  const { view, adapter } = await open(withPatients(...many(count)))
  adapter.saved.patients.push(newcomer(count + 1))
  await arrive(adapter)
  expect(notice(view).exists()).toBe(true)
  expect(rows(view)).toHaveLength(count)
})

test('only the loaded rows are compared', async () => {
  const { view, adapter } = await open(withPatients(...many(120)))
  adapter.saved.patients[59].fullName = 'Changed below' // the 61st row, not loaded yet
  await arrive(adapter)
  expect(notice(view).exists()).toBe(false)
  await scrollToEnd()
  expect(rows(view)).toHaveLength(100)
  adapter.saved.patients[20].fullName = 'Changed in the last row'
  await arrive(adapter)
  expect(notice(view).exists()).toBe(true)
})

test('the same data shows nothing and moves nothing', async () => {
  const { view, adapter } = await open(withPatients(...many(3)))
  const scroll = vi.spyOn(window, 'scrollTo')
  const focused = document.activeElement
  const before = view.get('main').html()
  await arrive(adapter)
  expect(view.get('main').html()).toBe(before)
  expect(document.activeElement).toBe(focused)
  expect(scroll).not.toHaveBeenCalled()
})

test('Refresh replaces the rows without scrolling, focuses the heading and paging goes on', async () => {
  const { view, adapter } = await open(withPatients(...many(120)))
  await scrollToEnd()
  adapter.saved.patients.push(newcomer(121))
  await arrive(adapter)
  const scroll = vi.spyOn(window, 'scrollTo')
  const heading = view.get('h2').element as HTMLElement
  const focus = vi.spyOn(heading, 'focus')
  await click(view, 'Refresh')
  expect(rows(view)).toHaveLength(100)
  expect(names(view)[0]).toBe('Patient 121')
  expect(notice(view).exists()).toBe(false)
  expect(document.activeElement).toBe(heading)
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  expect(scroll).not.toHaveBeenCalled()
  await scrollToEnd()
  expect(names(view)).toEqual(Array.from({ length: 121 }, (_, i) => `Patient ${121 - i}`))
})

test('at the end of the list, Refresh takes the new patients too', async () => {
  const { view, adapter } = await open(withPatients(...many(3)))
  adapter.saved.patients.push(newcomer(4), newcomer(5))
  await arrive(adapter)
  await click(view, 'Refresh')
  expect(names(view)).toEqual(['Patient 5', 'Patient 4', 'Patient 3', 'Patient 2', 'Patient 1'])
})

test('a failed read says so, and a later good one clears it', async () => {
  const { view, adapter, list } = await open(withPatients(patient()))
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await arrive(adapter)
  expect(notice(view).get('.failed').text()).toBe('Could not refresh. Try again.')
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await click(view, 'Refresh')
  expect(notice(view).get('.failed').text()).toBe('Could not refresh. Try again.')
  expect(rows(view)).toHaveLength(1)
  await arrive(adapter)
  expect(notice(view).exists()).toBe(false)
})

test('No patients yet stays until Refresh', async () => {
  const { view, adapter } = await open()
  adapter.saved.patients.push(patient())
  await arrive(adapter)
  expect(view.text()).toContain('No patients yet')
  await click(view, 'Refresh')
  expect(view.text()).not.toContain('No patients yet')
  expect(names(view)).toEqual(['Asha Patel'])
})

test('a page that loads while the comparison runs causes no false notice', async () => {
  const { view, adapter, list } = await open(withPatients(...many(120)))
  let answer!: (rows: Patient[]) => void
  const first = await adapter.listRecentPatients(0, 50)
  list.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
  await arrive(adapter)
  await scrollToEnd()
  expect(rows(view)).toHaveLength(100)
  answer(first)
  await flushPromises()
  expect(notice(view).exists()).toBe(false)
  expect(list.mock.lastCall).toEqual([0, 100])
})

test('results of the code lookup never change by themselves', async () => {
  const { view, adapter } = await open(withPatients(...twins()))
  await lookUp(view, '12')
  const matches = () => view.findAll('table')[0].html()
  const before = matches()
  adapter.saved.patients[1].fullName = 'Bharat Mehta'
  await arrive(adapter)
  expect(matches()).toBe(before)
  await click(view, 'Refresh')
  expect(matches()).toBe(before)
})

test('an answer after Home was left does nothing', async () => {
  const { view, adapter, list, router } = await open(withPatients(patient()))
  let answer!: (rows: Patient[]) => void
  list.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
  await arrive(adapter)
  await openRow(view, 0)
  const focused = document.activeElement
  answer([])
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('patient')
  expect(document.activeElement).toBe(focused)
})
