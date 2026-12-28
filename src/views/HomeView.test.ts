import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RouterView } from 'vue-router'
import { AdapterError, adapterKey, type Patient } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import { createAppRouter } from '../router'
import { useSession } from '../session'

const { setSession } = useSession()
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
  await flushPromises()
}

beforeEach(() => {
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
  await button(view, 'Try again').trigger('click')
  await flushPromises()
  expect(rows(view)).toHaveLength(1)
  expect(view.text()).not.toContain(NOT_LOADED)
})

test('a failed later page keeps the rows and waits to be asked', async () => {
  const { view, list } = await open(withPatients(...many(60)))
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await scrollToEnd()
  await scrollToEnd()
  expect(rows(view)).toHaveLength(50)
  expect(list).toHaveBeenCalledTimes(2)
  expect(view.get('table ~ div [role="alert"]').text()).toBe(NOT_LOADED)
  await button(view, 'Try again').trigger('click')
  await flushPromises()
  expect(rows(view)).toHaveLength(60)
})
