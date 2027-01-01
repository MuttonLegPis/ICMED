import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RouterView, type Router } from 'vue-router'
import { AdapterError, adapterKey, type CaseFileQuery, type CaseFileRow, type Patient } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import { homeState, resetHomeState } from '../home-state'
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
  resetHomeState()
  homeState.tab = 'files' // Today's tests are at the end and start from the reset state
  setStatus(null)
  scrolledTo(0)
  setSession({ kind: 'unlocked', clinicId: 'vasna', notice: null })
  inView = false
  vi.stubGlobal('IntersectionObserver', FakeObserver)
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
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

/** "Patient n" has code n. None has a visit and all share a date, so they are listed by code. */
const many = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    patient({ id: `p${i + 1}`, patientCode: `VAS-${String(i + 1).padStart(4, '0')}`, fullName: `Patient ${i + 1}` }),
  )

const withPatients = (...patients: Patient[]) => new MemoryAdapter({ patients })
const visit = (patientId: string, visitDate: string) => ({
  id: `${patientId}-${visitDate}`,
  patientId,
  clinicId: 'vasna' as const,
  visitDate,
  complain: '',
  treatment: '',
  footnote: '',
})
const query = (changes: Partial<CaseFileQuery> = {}): CaseFileQuery => ({
  unit: 'vasna',
  sort: 'lastVisit',
  descending: true,
  offset: 0,
  limit: 50,
  ...changes,
})
/** The queries asked so far. */
const asked = (list: { mock: { calls: [CaseFileQuery][] } }) => list.mock.calls.map(([q]) => q)
function later<T>() {
  let answer!: (value: T) => void
  let fail!: (error: unknown) => void
  const promise = new Promise<T>((resolve, reject) => {
    answer = resolve
    fail = reject
  })
  return { promise, answer, fail }
}

async function open(adapter = new MemoryAdapter()) {
  const list = vi.spyOn(adapter, 'listCaseFiles')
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

const tab = (view: View) => view.get('nav button[aria-current="page"]')
const names = (view: View) => rows(view).map((_, i) => nameIn(view, i).text())
const numbered = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `Patient ${from + i}`)
const cells = (view: View) => rows(view).map((row) => row.findAll('td').map((cell) => cell.text()))
const header = (view: View, label: string) => view.findAll('th').find((th) => th.text().startsWith(label))!
const sorted = (view: View) =>
  view
    .findAll('th')
    .filter((th) => th.attributes('aria-sort') !== undefined)
    .map((th) => [th.text(), th.attributes('aria-sort')])
const caption = (view: View) => view.get('.caption').text()
const radio = (view: View, value: string) => view.get<HTMLInputElement>(`input[type="radio"][value="${value}"]`)
const spinner = (view: View) => view.find('.loading')
async function press(view: View, label: string) {
  await header(view, label).get('button').trigger('click')
  await flushPromises()
}
async function choose(view: View, unit: string) {
  await radio(view, unit).setValue()
  await flushPromises()
}

test('the All case files tab lists the logged-in unit, with the tab in focus', async () => {
  const { view, list } = await open(withPatients(patient()))
  expect(view.get('h1').text()).toBe('Home')
  expect(view.get('h1').classes()).toContain('visually-hidden')
  expect(tab(view).text()).toBe('All case files')
  expect(tab(view).attributes('aria-current')).toBe('page')
  expect(document.activeElement).toBe(tab(view).element)
  expect(button(view, 'New patient').exists()).toBe(true)
  expect(view.get('legend').text()).toBe('Unit')
  expect(view.get('legend').classes()).toContain('visually-hidden')
  expect(view.findAll('fieldset label').map((l) => l.text())).toEqual(['Vasna', 'Vadodara', 'All'])
  expect(radio(view, 'vasna').element.checked).toBe(true)
  expect(caption(view)).toBe('Registered at Vasna')
  expect(view.findAll('th button').map((b) => b.text())).toEqual(['Name', 'Code', 'Last visit▼', 'Unit'])
  expect(view.findAll('input:not([type="radio"])')).toHaveLength(0)
  expect(view.text()).not.toContain('Recent patients')
  expect(asked(list)).toEqual([query()])
})

test('at Vadodara the filter starts on Vadodara', async () => {
  setSession({ kind: 'unlocked', clinicId: 'vadodara', notice: null })
  const { view, list } = await open()
  expect(radio(view, 'vadodara').element.checked).toBe(true)
  expect(caption(view)).toBe('Registered at Vadodara')
  expect(asked(list)).toEqual([query({ unit: 'vadodara' })])
})

test('a row shows name, code, last visit and the registering unit', async () => {
  const adapter = new MemoryAdapter({
    patients: [
      patient({ id: 'seen', fullName: 'Seen', openedDate: '2026-12-01' }),
      patient({ id: 'new', fullName: 'New', patientCode: 'VAS-0013', openedDate: '2026-12-03', duplicateCode: true }),
      patient({ id: 'bare', fullName: 'Bare', patientCode: null, openedDate: null }),
      patient({ id: 'other', fullName: 'Other', patientCode: 'VAD-0001', clinicId: 'vadodara', openedDate: '2026-12-02' }),
    ],
    visits: [visit('seen', '2026-12-20T05:00:00Z'), visit('seen', '2026-12-27T05:00:00Z')],
  })
  const { view } = await open(adapter)
  await choose(view, 'all')
  expect(caption(view)).toBe('Registered at either unit')
  expect(cells(view)).toEqual([
    ['Seen', 'VAS-0012', '27 Dec 2026', 'Vasna'],
    ['New', 'VAS-0013 Duplicate code', 'No visits (registered 3 Dec 2026)', 'Vasna'],
    ['Other', 'VAD-0001', 'No visits (registered 2 Dec 2026)', 'Vadodara'],
    ['Bare', '', 'No visits', 'Vasna'],
  ])
  expect(rows(view)[1].findAll('td')[2].find('.muted').exists()).toBe(true)
  expect(rows(view)[0].findAll('td')[2].find('.muted').exists()).toBe(false)
})

test('a header sorts, a second press reverses it, and only that column says so', async () => {
  const { view, list } = await open(withPatients(patient()))
  expect(sorted(view)).toEqual([['Last visit▼', 'descending']])
  const steps: [string, CaseFileQuery['sort'], boolean][] = [
    ['Name', 'name', false],
    ['Name', 'name', true],
    ['Code', 'code', false],
    ['Unit', 'unit', false],
    ['Last visit', 'lastVisit', true],
    ['Last visit', 'lastVisit', false],
  ]
  for (const [label, sort, descending] of steps) {
    list.mockClear()
    await press(view, label)
    expect(asked(list)).toEqual([query({ sort, descending })])
    expect(sorted(view)).toEqual([[`${label}${descending ? '▼' : '▲'}`, descending ? 'descending' : 'ascending']])
    expect(header(view, label).get('[aria-hidden="true"]').text()).toBe(descending ? '▼' : '▲')
  }
})

test.each([
  ['sort', (view: View) => press(view, 'Name'), query({ sort: 'name', descending: false })],
  ['unit', (view: View) => choose(view, 'all'), query({ unit: null })],
])('a new %s asks for the first 50, goes to the top and keeps the old rows until the answer', async (_, act, wanted) => {
  const { view, list } = await open(withPatients(...many(120)))
  await scrollToEnd()
  const scroll = vi.spyOn(window, 'scrollTo')
  const answer = later<CaseFileRow[]>()
  list.mockClear().mockReturnValueOnce(answer.promise)
  await act(view)
  expect(asked(list)).toEqual([wanted])
  expect(scroll.mock.calls).toEqual([[0, 0]])
  expect(rows(view)).toHaveLength(100)
  expect(caption(view)).toBe('Registered at Vasna')
  expect(sorted(view)).toEqual([['Last visit▼', 'descending']])
  expect(spinner(view).exists()).toBe(false)
  answer.answer([{ ...patient({ fullName: 'Only' }), lastVisit: null }])
  await flushPromises()
  expect(names(view)).toEqual(['Only'])
})

test('the answer to an earlier choice is ignored', async () => {
  const { view, list } = await open(withPatients(patient()))
  const first = later<CaseFileRow[]>()
  const second = later<CaseFileRow[]>()
  list.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
  await press(view, 'Name')
  await choose(view, 'all')
  second.answer([{ ...patient({ fullName: 'Second' }), lastVisit: null }])
  await flushPromises()
  first.answer([{ ...patient({ fullName: 'First' }), lastVisit: null }])
  await flushPromises()
  expect(names(view)).toEqual(['Second'])
  expect(caption(view)).toBe('Registered at either unit')
})

test.each(['answer', 'fail'] as const)('a next page of an earlier choice that does %s is ignored', async (end) => {
  const { view, list } = await open(withPatients(...many(60)))
  const page = later<CaseFileRow[]>()
  list.mockReturnValueOnce(page.promise)
  await scrollToEnd()
  await press(view, 'Name')
  const before = names(view)
  if (end === 'answer') page.answer([{ ...patient({ id: 'late', fullName: 'Late' }), lastVisit: null }])
  else page.fail(new AdapterError('internal'))
  await flushPromises()
  expect(names(view)).toEqual(before)
  expect(view.find('[role="alert"]').exists()).toBe(false)
})

test('the next 50 load when the end scrolls into view, until a short page', async () => {
  const { view, list } = await open(withPatients(...many(60)))
  expect(rows(view)).toHaveLength(50)
  await scrollToEnd()
  expect(names(view)).toEqual(numbered(1, 60))
  await scrollToEnd()
  expect(asked(list)).toEqual([query(), query({ offset: 50 })])
})

test('with 50 patients the second page is empty and nothing changes', async () => {
  const { view, list } = await open(withPatients(...many(50)))
  const before = view.get('main').html()
  await scrollToEnd()
  await scrollToEnd()
  expect(list).toHaveBeenCalledTimes(2)
  expect(view.get('main').html()).toBe(before)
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
  expect(asked(list)).toEqual([query(), query({ offset: 50 }), query({ offset: 100 })])
})

test('a patient that sync pushed into the next page is not shown twice', async () => {
  const { view, adapter, list } = await open(withPatients(...many(120)))
  adapter.saved.patients.push(patient({ id: 'first', fullName: 'Ahead', openedDate: '2026-12-29' }))
  await scrollToEnd()
  expect(names(view)).toEqual(numbered(1, 99))
  await scrollToEnd()
  expect(names(view)).toEqual(numbered(1, 120))
  // Paging goes by the rows read, not the rows added, so a repeat is never asked for again.
  expect(asked(list).map((q) => q.offset)).toEqual([0, 50, 100])
})

test('the first load shows the headers and a spinner, and neither rows nor an empty state', async () => {
  const adapter = new MemoryAdapter()
  const answer = later<CaseFileRow[]>()
  vi.spyOn(adapter, 'listCaseFiles').mockReturnValueOnce(answer.promise)
  const { view } = await open(adapter)
  expect(view.findAll('th')).toHaveLength(4)
  expect(rows(view)).toHaveLength(0)
  expect(view.get('table ~ .loading').attributes('role')).toBe('status')
  expect(spinner(view).text()).toBe('Loading patients')
  expect(view.text()).not.toContain('No patients yet')
  answer.answer([])
  await flushPromises()
  expect(spinner(view).exists()).toBe(false)
  expect(view.text()).toContain('No patients yet')
})

test('while the next page loads the spinner is below the rows', async () => {
  const { view, list } = await open(withPatients(...many(60)))
  list.mockReturnValueOnce(new Promise(() => {}))
  await scrollToEnd()
  expect(rows(view)).toHaveLength(50)
  expect(view.get('table ~ .loading').text()).toBe('Loading patients')
})

test.each([
  ['vasna', 'Select New patient to add the first one.'],
  ['all', 'Select New patient to add the first one.'],
  ['vadodara', 'Patients registered at Vadodara will be listed here after sync.'],
])('an empty list for %s says so', async (unit, body) => {
  const { view } = await open()
  if (unit !== 'vasna') await choose(view, unit)
  expect(view.find('table').exists()).toBe(false)
  expect(view.get('h2').text()).toBe('No patients yet')
  expect(view.get('.empty p').text()).toBe(body)
  expect(button(view, 'New patient').exists()).toBe(true)
})

const notLoaded = (view: View) => view.get('[role="alert"]').text()

// Focused first: a scripted click does not move focus.
async function tryAgain(view: View) {
  const again = button(view, 'Try again')
  again.element.focus()
  await again.trigger('click')
  await flushPromises()
}

test.each([
  ['patients', 1],
  ['nobody', 0],
])('a failed first load can be tried again, and finds %s', async (_, count) => {
  const adapter = withPatients(...many(count))
  vi.spyOn(adapter, 'listCaseFiles').mockRejectedValueOnce(new AdapterError('internal'))
  const { view, list } = await open(adapter)
  expect(notLoaded(view)).toBe(NOT_LOADED)
  expect(rows(view)).toHaveLength(0)
  expect(view.text()).not.toContain('No patients yet')
  await scrollToEnd()
  expect(list).toHaveBeenCalledTimes(1)
  const answer = later<CaseFileRow[]>()
  list.mockReturnValueOnce(answer.promise)
  await tryAgain(view)
  expect(view.get('table ~ .loading').text()).toBe('Loading patients')
  answer.answer(await new MemoryAdapter({ patients: many(count) }).listCaseFiles(query()))
  await flushPromises()
  expect(view.find('[role="alert"]').exists()).toBe(false)
  expect(document.activeElement).toBe(count ? nameIn(view, 0).element : tab(view).element)
})

test('a failed next page keeps the rows and waits to be asked', async () => {
  const { view, list } = await open(withPatients(...many(60)))
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await scrollToEnd()
  await scrollToEnd()
  expect(rows(view)).toHaveLength(50)
  expect(list).toHaveBeenCalledTimes(2)
  expect(view.get('table ~ div [role="alert"]').text()).toBe(NOT_LOADED)
  await tryAgain(view)
  expect(asked(list).at(-1)).toEqual(query({ offset: 50 }))
  expect(rows(view)).toHaveLength(60)
  expect(document.activeElement).toBe(nameIn(view, 50).element)
})

test('a failed re-sort keeps the rows, brings the message into view and starts again from the first row', async () => {
  const { view, list } = await open(withPatients(...many(60)))
  await scrollToEnd()
  const intoView = vi.spyOn(Element.prototype, 'scrollIntoView')
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await press(view, 'Name')
  expect(notLoaded(view)).toBe(NOT_LOADED)
  expect(intoView).toHaveBeenCalledOnce()
  expect(rows(view)).toHaveLength(60)
  expect(sorted(view)).toEqual([['Last visit▼', 'descending']])
  await scrollToEnd()
  expect(list).toHaveBeenCalledTimes(3)
  const scroll = vi.spyOn(window, 'scrollTo')
  await tryAgain(view)
  expect(asked(list).at(-1)).toEqual(query({ sort: 'name', descending: false }))
  expect(rows(view)).toHaveLength(50)
  expect(scroll).toHaveBeenCalledWith(0, 0)
  expect(document.activeElement).toBe(nameIn(view, 0).element)
})

test('after a failed re-sort a press on the same header asks for what it asked before', async () => {
  const { view, list } = await open(withPatients(patient()))
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await press(view, 'Name')
  await press(view, 'Name')
  expect(asked(list).at(-1)).toEqual(query({ sort: 'name', descending: false }))
  expect(sorted(view)).toEqual([['Name▲', 'ascending']])
  expect(view.find('[role="alert"]').exists()).toBe(false)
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
  const list = vi.spyOn(adapter, 'listCaseFiles')
  if (!count) list.mockRejectedValueOnce(new AdapterError('internal'))
  const { view } = await open(adapter)
  if (count) {
    list.mockRejectedValueOnce(new AdapterError('internal'))
    await scrollToEnd()
  }
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await tryAgain(view)
  expect(notLoaded(view)).toBe(NOT_LOADED)
  expect(document.activeElement).toBe(button(view, 'Try again').element)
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

async function click(view: View, label: string) {
  await button(view, label).trigger('click')
  await flushPromises()
}
async function openRow(view: View, index: number) {
  await rows(view)[index].get('button').trigger('click')
  await flushPromises()
}
const nameIn = (view: View, index: number) => rows(view)[index].get('button')
const startsAtTopOnTheTab = (view: View, scroll: { mock: { calls: unknown[][] } }) => {
  expect(scroll.mock.calls.at(-1)).toEqual([0, 0])
  expect(document.activeElement).toBe(tab(view).element)
}

const opened = (view: View) => view.findAll('tbody tr.opened').map((row) => row.get('button').text())
const back = (view: View) => click(view, 'Back to patients')
/** Where every row says it is on the screen. jsdom itself has no layout. */
const rowsStandAt = (top: number) =>
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top, bottom: top + 40 } as DOMRect)

/** All units, by name from Z, 100 rows loaded, scrolled to 1200 and row 70 opened. */
async function deepInTheList() {
  const page = await open(withPatients(...many(120)))
  await choose(page.view, 'all')
  await press(page.view, 'Name')
  await press(page.view, 'Name')
  await scrollToEnd()
  const before = rows(page.view).map((row) => row.text())
  const name = nameIn(page.view, 69).text()
  const id = `p${name.split(' ')[1]}`
  scrolledTo(1200)
  await openRow(page.view, 69)
  scrolledTo(0)
  page.list.mockClear()
  return { ...page, before, name, id }
}
const reversed = (changes: Partial<CaseFileQuery>) => query({ unit: null, sort: 'name', ...changes })

test('Back returns to the same filter, sort, rows, scroll place and row', async () => {
  const { view, router, list, before, name } = await deepInTheList()
  expect(router.currentRoute.value.name).toBe('patient')
  const scroll = vi.spyOn(window, 'scrollTo')
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  await back(view)
  expect(radio(view, 'all').element.checked).toBe(true)
  expect(asked(list)).toEqual([reversed({ limit: 100 })])
  expect(sorted(view)).toEqual([['Name▼', 'descending']])
  expect(rows(view).map((row) => row.text())).toEqual(before)
  expect(scroll.mock.calls.at(-1)).toEqual([0, 1200])
  expect(opened(view)).toEqual([name])
  expect(document.activeElement).toBe(nameIn(view, 69).element)
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })

  await scrollToEnd()
  expect(rows(view)).toHaveLength(120)
  expect(asked(list)).toEqual([reversed({ limit: 100 }), reversed({ offset: 100 })])
})

test('the rows reloaded on return are fresh', async () => {
  const { view, adapter } = await open(withPatients(patient()))
  await openRow(view, 0)
  adapter.saved.patients[0].fullName = 'Asha Shah'
  await back(view)
  expect(nameIn(view, 0).text()).toBe('Asha Shah')
  expect(document.activeElement).toBe(nameIn(view, 0).element)
})

test('the highlight stays until another row is opened, also over New patient', async () => {
  const { view } = await open(withPatients(...many(3)))
  expect(opened(view)).toEqual([])
  await openRow(view, 1)
  await back(view)
  await click(view, 'New patient')
  await back(view)
  expect(opened(view)).toEqual(['Patient 2'])
  expect(document.activeElement).toBe(nameIn(view, 1).element)
  await openRow(view, 2)
  await back(view)
  expect(opened(view)).toEqual(['Patient 3'])
})

test.each([
  [
    'Search',
    async (_: View, router: Router): Promise<void> => {
      await router.push({ name: 'patient', params: { id: 'p3' } })
    },
  ],
  [
    'a match on the patient form',
    async (view: View) => {
      await click(view, 'New patient')
      await view.get('input[autocomplete="off"]').setValue('Patient 3')
      const match = 'button[aria-label="Open file for Patient 3, VAS-0003"]'
      await vi.waitFor(() => expect(view.find(match).exists()).toBe(true)) // the panel waits for typing to stop
      await view.get(match).trigger('click')
      // The form holds typed text, but opening a match asks nothing.
    },
  ],
  [
    'an edit',
    async (view: View, router: Router) => {
      await router.push({ name: 'patient', params: { id: 'p3' } })
      await flushPromises()
      await click(view, 'Edit patient')
      await view.get('input[autocomplete="off"]').setValue('Patient 3 edited')
      await view.get('form').trigger('submit')
    },
  ],
] as const)('Back from a file opened by %s restores the same place', async (_, leave) => {
  const { view, router, list } = await open(withPatients(...many(120)))
  await scrollToEnd()
  await openRow(view, 69)
  await back(view)
  scrolledTo(900)
  list.mockClear()
  await leave(view, router)
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('patient')
  const scroll = vi.spyOn(window, 'scrollTo')
  await back(view)
  expect(asked(list)).toEqual([query({ limit: 100 })])
  expect(scroll.mock.calls.at(-1)).toEqual([0, 900])
  expect(opened(view)).toEqual(['Patient 70'])
  expect(document.activeElement).toBe(nameIn(view, 69).element)
})

test('a row that has moved out of view is scrolled into view', async () => {
  rowsStandAt(100)
  const intoView = vi.spyOn(Element.prototype, 'scrollIntoView')
  const { view } = await open(withPatients(...many(3)))
  await openRow(view, 1)
  await back(view)
  // "nearest" moves nothing when the row is still on the screen.
  expect(intoView.mock.calls).toEqual([[{ block: 'nearest' }]])
  expect(intoView.mock.contexts).toEqual([rows(view)[1].element])
})

test('a place that the doctor scrolled to, away from the opened row, is kept', async () => {
  const at = rowsStandAt(100)
  const intoView = vi.spyOn(Element.prototype, 'scrollIntoView')
  const { view } = await open(withPatients(...many(3)))
  await openRow(view, 1)
  await back(view)
  intoView.mockClear()
  at.mockReturnValue({ top: -900, bottom: -860 } as DOMRect)
  await click(view, 'New patient')
  await back(view)
  expect(intoView).not.toHaveBeenCalled()
  expect(opened(view)).toEqual(['Patient 2'])
})

test('when the opened row has left the list, the scroll place comes back and the tab has focus', async () => {
  const { view, adapter } = await open(withPatients(...many(3)))
  const scroll = vi.spyOn(window, 'scrollTo')
  scrolledTo(300)
  await openRow(view, 1)
  adapter.saved.patients[1].clinicId = 'vadodara' // no longer in the Vasna list
  await back(view)
  expect(names(view)).toEqual(['Patient 1', 'Patient 3'])
  expect(scroll.mock.calls.at(-1)).toEqual([0, 300])
  expect(opened(view)).toEqual([])
  expect(document.activeElement).toBe(tab(view).element)
})

test('after a registration Home is at the top of a fresh list, with filter and sort kept', async () => {
  const { view, list, before } = await deepInTheList()
  expect(before).toHaveLength(100)
  await back(view)
  scrolledTo(1200)
  await click(view, 'New patient')
  await view.get('input[autocomplete="off"]').setValue('New Person')
  await view.get('input[type="radio"][value="female"]').setValue()
  await view.get('form').trigger('submit')
  await flushPromises()
  const scroll = vi.spyOn(window, 'scrollTo')
  list.mockClear()
  await back(view)
  expect(asked(list)).toEqual([reversed({})])
  expect(rows(view)).toHaveLength(50)
  expect(scroll.mock.calls).toEqual([[0, 0], [0, 0]])
  expect(opened(view)).toEqual([])
  expect(document.activeElement).toBe(tab(view).element)
})

test('after a cancelled form the place stays', async () => {
  const { view, list, name } = await deepInTheList()
  await back(view)
  scrolledTo(700)
  await click(view, 'New patient')
  list.mockClear()
  const scroll = vi.spyOn(window, 'scrollTo')
  await back(view)
  expect(asked(list)).toEqual([reversed({ limit: 100 })])
  expect(scroll.mock.calls.at(-1)).toEqual([0, 700])
  expect(opened(view)).toEqual([name])
})

test('only ids and view settings are kept', async () => {
  const { view, id } = await deepInTheList()
  expect(view.get('h1').text()).toBe(`Patient ${id.slice(1)}`)
  expect(homeState).toEqual({
    tab: 'files',
    unit: 'all',
    sort: 'name',
    descending: true,
    scrollY: 1200,
    count: 100,
    openedId: id,
    openedInView: false,
  })
})

test('leaving before the reload answers keeps the place', async () => {
  const { view, list, router } = await deepInTheList()
  list.mockReturnValueOnce(new Promise(() => {}))
  await router.push('/home')
  await flushPromises()
  await click(view, 'New patient')
  await back(view)
  expect(asked(list).at(-1)).toEqual(reversed({ limit: 100 }))
})

test('a failed reload on return says so and leaves focus on the tab', async () => {
  const { view, list } = await open(withPatients(patient()))
  await openRow(view, 0)
  list.mockRejectedValueOnce(new AdapterError('internal'))
  await click(view, 'Back to patients')
  expect(notLoaded(view)).toBe(NOT_LOADED)
  expect(button(view, 'Try again').exists()).toBe(true)
  expect(document.activeElement).toBe(tab(view).element)
})

/** Records from the other unit were stored: the header reads a higher revision. */
async function arrive(adapter: MemoryAdapter) {
  adapter.syncStatus = { ...adapter.syncStatus, revision: adapter.syncStatus.revision + 1 }
  setStatus(adapter.syncStatus)
  await flushPromises()
}

const notice = (view: View) => view.find('.controls [role="status"]')
const newcomer = (code: number) =>
  patient({
    id: `p${code}`,
    patientCode: `VAS-${String(code).padStart(4, '0')}`,
    fullName: `Patient ${code}`,
    openedDate: '2026-12-29', // listed first
  })

test('a name changed at the other unit shows the notice beside the filter; the table waits for Refresh', async () => {
  const { view, adapter } = await open(withPatients(patient()))
  expect(notice(view).exists()).toBe(false)
  adapter.saved.patients[0].fullName = 'Asha Shah'
  await arrive(adapter)
  expect(notice(view).text()).toContain('Changes from the other unit')
  expect(notice(view).get('button').text()).toBe('Refresh')
  expect(notice(view).element.previousElementSibling?.tagName).toBe('FIELDSET')
  expect(names(view)).toEqual(['Asha Patel'])
})

test.each([0, 3, 50])('a patient added to a list of %i shows the notice', async (count) => {
  const { view, adapter } = await open(withPatients(...many(count)))
  adapter.saved.patients.push(newcomer(count + 1))
  await arrive(adapter)
  expect(notice(view).exists()).toBe(true)
  expect(rows(view)).toHaveLength(count)
})

test('the comparison is for the rows of the shown filter and sort', async () => {
  const { view, adapter, list } = await open(withPatients(...many(3)))
  await choose(view, 'all')
  await press(view, 'Name')
  await arrive(adapter)
  expect(asked(list).at(-1)).toEqual(query({ unit: null, sort: 'name', descending: false, limit: 53 }))
  expect(notice(view).exists()).toBe(false)
})

test('only the loaded rows are compared', async () => {
  const { view, adapter } = await open(withPatients(...many(120)))
  adapter.saved.patients[59].fullName = 'Changed below' // the 60th row, not loaded yet
  await arrive(adapter)
  expect(notice(view).exists()).toBe(false)
  await scrollToEnd()
  expect(rows(view)).toHaveLength(100)
  adapter.saved.patients[20].fullName = 'Changed above'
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

test('Refresh replaces the rows without scrolling, focuses the tab and paging goes on', async () => {
  const { view, adapter } = await open(withPatients(...many(120)))
  await scrollToEnd()
  adapter.saved.patients.push(newcomer(121))
  await arrive(adapter)
  const scroll = vi.spyOn(window, 'scrollTo')
  const focus = vi.spyOn(tab(view).element as HTMLElement, 'focus')
  await click(view, 'Refresh')
  expect(rows(view)).toHaveLength(100)
  expect(names(view)[0]).toBe('Patient 121')
  expect(notice(view).exists()).toBe(false)
  expect(document.activeElement).toBe(tab(view).element)
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  expect(scroll).not.toHaveBeenCalled()
  await scrollToEnd()
  expect(names(view)).toEqual(['Patient 121', ...numbered(1, 120)])
})

test('at the end of the list, Refresh takes the new patients too', async () => {
  const { view, adapter } = await open(withPatients(...many(3)))
  adapter.saved.patients.push(newcomer(4), newcomer(5))
  await arrive(adapter)
  await click(view, 'Refresh')
  expect(names(view)).toEqual(['Patient 4', 'Patient 5', 'Patient 1', 'Patient 2', 'Patient 3'])
})

test('a new answer for a new choice removes the notice', async () => {
  const { view, adapter } = await open(withPatients(patient()))
  adapter.saved.patients[0].fullName = 'Asha Shah'
  await arrive(adapter)
  expect(notice(view).exists()).toBe(true)
  await press(view, 'Name')
  expect(notice(view).exists()).toBe(false)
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
  const comparison = later<CaseFileRow[]>()
  const first = await adapter.listCaseFiles(query())
  list.mockReturnValueOnce(comparison.promise)
  await arrive(adapter)
  await scrollToEnd()
  expect(rows(view)).toHaveLength(100)
  comparison.answer(first)
  await flushPromises()
  expect(notice(view).exists()).toBe(false)
  expect(asked(list).at(-1)).toEqual(query({ limit: 100 }))
})

test.each(['answers', 'fails'])('a comparison that %s after a newer one changes nothing', async (how) => {
  const { view, adapter, list } = await open(withPatients(patient()))
  const older = later<CaseFileRow[]>()
  const unchanged = await adapter.listCaseFiles(query())
  list.mockReturnValueOnce(older.promise)
  await arrive(adapter)
  adapter.saved.patients[0].fullName = 'Asha Shah'
  await arrive(adapter)
  const newer = notice(view).html()
  if (how === 'fails') older.fail(new AdapterError('internal'))
  else older.answer(unchanged)
  await flushPromises()
  expect(notice(view).html()).toBe(newer)
  expect(notice(view).text()).toContain('Changes from the other unit')
})

test('a change that arrives while a new choice loads is noticed after its answer', async () => {
  const { view, adapter, list } = await open(withPatients(patient()))
  const sorting = later<CaseFileRow[]>()
  const old = await adapter.listCaseFiles(query())
  list.mockReturnValueOnce(sorting.promise)
  await press(view, 'Name')
  adapter.saved.patients[0].fullName = 'Asha Shah'
  await arrive(adapter)
  expect(notice(view).exists()).toBe(false)
  sorting.answer(old) // read before the change was stored
  await flushPromises()
  expect(notice(view).exists()).toBe(true)
})

test('an answer after Home was left does nothing', async () => {
  const { view, adapter, list, router } = await open(withPatients(patient()))
  const comparison = later<CaseFileRow[]>()
  list.mockReturnValueOnce(comparison.promise)
  await arrive(adapter)
  await openRow(view, 0)
  const focused = document.activeElement
  comparison.answer([])
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('patient')
  expect(document.activeElement).toBe(focused)
})

// Today's visits. The clock stands at 30 December 2026, 3:30 pm in India, unless a test moves it.
function clock(at = '2026-12-30T10:00:00Z') {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.setSystemTime(new Date(at))
}
async function openToday(adapter = new MemoryAdapter()) {
  resetHomeState()
  const today = vi.spyOn(adapter, 'listTodaysVisits')
  return { ...(await open(adapter)), today }
}
const AT = '2026-12-30T05:12:00.000Z' // 10:42 am
const seenToday = (count: number) =>
  new MemoryAdapter({ patients: many(count), visits: many(count).map((p) => visit(p.id, AT)) })
const headers = (view: View) => view.findAll('th').map((th) => th.text())
const NO_VISITS = 'Could not load visits.'
const DATE = 'Wednesday, 30 December 2026'
const NEXT_DATE = 'Thursday, 31 December 2026'

test("Home opens on Today's visits of the logged-in unit, with the tab in focus", async () => {
  clock()
  const { view, today, list } = await openToday(seenToday(1))
  expect(view.findAll('nav button').map((b) => b.text())).toEqual(["Today's visits", 'All case files'])
  expect(tab(view).text()).toBe("Today's visits")
  expect(document.activeElement).toBe(tab(view).element)
  expect(radio(view, 'vasna').element.checked).toBe(true)
  expect(caption(view)).toBe(`${DATE} · visits at Vasna`)
  expect(today.mock.calls).toEqual([['vasna']])
  expect(list).not.toHaveBeenCalled()
  await choose(view, 'all')
  expect(caption(view)).toBe(`${DATE} · visits at both units`)
  expect(today.mock.calls.at(-1)).toEqual([null])
})

test("today's row shows time, code, name, age, gender and treatment, and the unit only for both", async () => {
  clock()
  const adapter = new MemoryAdapter({
    patients: [
      patient(),
      patient({ id: 'b', fullName: 'Bina', patientCode: 'VAS-0013', age: null, gender: 'other' }),
    ],
    visits: [
      { ...visit('a', AT), treatment: 'rest' },
      { ...visit('a', '2026-12-30T04:00:00.000Z'), treatment: 'older' },
      { ...visit('a', '2026-12-30T06:30:00.000Z'), clinicId: 'vadodara' as 'vasna', treatment: 'there' },
      visit('b', '2026-12-30T03:00:00.000Z'),
    ],
  })
  const { view } = await openToday(adapter)
  expect(headers(view)).toEqual(['Time', 'Code', 'Name', 'Age', 'Gender', 'Treatment'])
  expect(view.findAll('th button')).toHaveLength(0)
  expect(cells(view)).toEqual([
    ['10:42 am', 'VAS-0012', 'Asha Patel2 visits', '40 yrs', 'Female', 'rest'],
    ['8:30 am', 'VAS-0013', 'Bina', '', 'Other', ''],
  ])
  expect(nameIn(view, 0).text()).toBe('Asha Patel')
  expect(rows(view)[0].get('.muted').text()).toBe('2 visits')
  expect(rows(view)[1].find('.muted').exists()).toBe(false)
  await choose(view, 'all')
  expect(headers(view)).toEqual(['Time', 'Code', 'Name', 'Age', 'Gender', 'Unit', 'Treatment'])
  expect(cells(view)).toEqual([
    ['12:00 pm', 'VAS-0012', 'Asha Patel3 visits', '40 yrs', 'Female', 'Vasna, Vadodara', 'there'],
    ['8:30 am', 'VAS-0013', 'Bina', '', 'Other', 'Vasna', ''],
  ])
})

test.each([
  ['<ul><li>one</li><li>two</li></ul><div>three<br>four</div>', 'one two three four'],
  ['<img src=x onerror="alert(1)">safe', 'safe'],
  ['<script>alert(1)</script><b onclick="alert(1)">bold</b>', 'bold'],
  ['', ''],
])('the treatment %s is shown as one line of text', async (treatment, shown) => {
  clock()
  const { view } = await openToday(
    new MemoryAdapter({ patients: [patient()], visits: [{ ...visit('a', AT), treatment }] }),
  )
  const cell = rows(view)[0].findAll('td')[5]
  expect(cell.text()).toBe(shown)
  expect(cell.element.children).toHaveLength(0)
  expect(view.find('img, script').exists()).toBe(false)
})

test('a tab goes to the top and keeps the old table and caption until the answer', async () => {
  clock()
  const { view, list } = await openToday(seenToday(3))
  await choose(view, 'all')
  const scroll = vi.spyOn(window, 'scrollTo')
  const answer = later<CaseFileRow[]>()
  list.mockReturnValueOnce(answer.promise)
  await click(view, 'All case files')
  expect(list.mock.calls).toEqual([[query({ unit: null })]])
  expect(scroll.mock.calls).toEqual([[0, 0]])
  expect(tab(view).text()).toBe('All case files')
  expect(caption(view)).toBe(`${DATE} · visits at both units`)
  expect(headers(view)[0]).toBe('Time')
  expect(rows(view)).toHaveLength(3)
  answer.answer([])
  await flushPromises()
  expect(caption(view)).toBe('Registered at either unit')
  expect(radio(view, 'all').element.checked).toBe(true)
})

test('a late answer for the other tab is ignored', async () => {
  clock()
  const { view, list } = await openToday(seenToday(1))
  const files = later<CaseFileRow[]>()
  list.mockReturnValueOnce(files.promise)
  await click(view, 'All case files')
  await click(view, "Today's visits")
  files.answer([{ ...patient({ fullName: 'Late' }), lastVisit: null }])
  await flushPromises()
  expect(names(view)).toEqual(['Patient 1'])
  expect(caption(view)).toBe(`${DATE} · visits at Vasna`)
})

test.each([
  ['vasna', 'Visits written at Vasna today will be listed here.'],
  ['vadodara', 'Visits written at Vadodara today will be listed here.'],
  ['all', 'Visits written today at either unit will be listed here.'],
])('a day without visits for %s says so, and never before the answer', async (unit, body) => {
  clock()
  const adapter = new MemoryAdapter()
  const answer = later<never[]>()
  vi.spyOn(adapter, 'listTodaysVisits').mockReturnValueOnce(answer.promise)
  resetHomeState()
  const { view } = await open(adapter)
  expect(view.text()).not.toContain('No visits today')
  expect(headers(view)[0]).toBe('Time')
  expect(spinner(view).text()).toBe('Loading patients')
  answer.answer([])
  await flushPromises()
  if (unit !== 'vasna') await choose(view, unit)
  expect(view.get('h2').text()).toBe('No visits today')
  expect(view.get('.empty p').text()).toBe(body)
})

test.each([
  ['visits', 1],
  ['nobody', 0],
])('a failed load of today can be tried again, and finds %s', async (_, count) => {
  clock()
  const adapter = seenToday(count)
  vi.spyOn(adapter, 'listTodaysVisits').mockRejectedValueOnce(new AdapterError('internal'))
  resetHomeState()
  const { view } = await open(adapter)
  expect(notLoaded(view)).toBe(NO_VISITS)
  expect(view.text()).not.toContain('No visits today')
  await tryAgain(view)
  expect(view.find('[role="alert"]').exists()).toBe(false)
  expect(document.activeElement).toBe(count ? nameIn(view, 0).element : tab(view).element)
})

test('all of 120 rows load in one request, and the end of the list asks for nothing', async () => {
  clock()
  const { view, today, list } = await openToday(seenToday(120))
  expect(rows(view)).toHaveLength(120)
  await scrollToEnd()
  expect(today).toHaveBeenCalledOnce()
  expect(list).not.toHaveBeenCalled()
})

test("a visit that arrives shows the notice on today's list, and Refresh focuses the tab", async () => {
  clock()
  const adapter = seenToday(1)
  const { view } = await openToday(adapter)
  adapter.saved.visits.push({ ...visit('p1', '2026-12-30T06:30:00.000Z'), patientId: 'p1' })
  await arrive(adapter)
  expect(notice(view).text()).toContain('Changes from the other unit')
  expect(cells(view)[0][0]).toBe('10:42 am')
  await click(view, 'Refresh')
  expect(cells(view)[0][0]).toBe('12:00 pm')
  expect(notice(view).exists()).toBe(false)
  expect(document.activeElement).toBe(tab(view).element)
})

test.each(["Today's visits", 'All case files'])('Back from a file opened in %s restores that tab and row', async (label) => {
  clock()
  const { view } = await openToday(seenToday(3))
  await click(view, label)
  await openRow(view, 1)
  await back(view)
  expect(tab(view).text()).toBe(label)
  expect(opened(view)).toEqual(['Patient 2'])
  expect(document.activeElement).toBe(nameIn(view, 1).element)
})

test.each([
  ['vasna', 'vadodara'],
  ['vasna', 'all'],
  ['vadodara', 'vasna'],
  ['vadodara', 'all'],
] as const)('logged in at %s, the unit %s chosen on Today is still chosen after every Back', async (login, unit) => {
  clock()
  setSession({ kind: 'unlocked', clinicId: login, notice: null })
  const units = ['vasna', 'vadodara'] as const
  const adapter = new MemoryAdapter({
    patients: units.map((clinicId) => patient({ id: clinicId, clinicId })),
    // The helper's type is Vasna's only.
    visits: units.map((clinicId) => ({ ...visit(clinicId, AT), clinicId: clinicId as 'vasna' })),
  })
  const { view } = await openToday(adapter)
  expect(radio(view, login).element.checked).toBe(true)
  await choose(view, unit)
  const chosen = caption(view)
  for (const leave of [
    () => openRow(view, 0),
    () => click(view, 'New patient'),
    () => click(view, 'Settings'),
    () => click(view, 'Trash'),
  ]) {
    await leave()
    expect(view.find('.caption').exists()).toBe(false) // Home was left
    await (button(view, 'Back') ? click(view, 'Back') : back(view))
    expect(radio(view, unit).element.checked).toBe(true)
    expect(caption(view)).toBe(chosen)
  }
})

test("a patient registered from Today comes back to the top of Today, with no highlight", async () => {
  clock()
  const { view } = await openToday(seenToday(3))
  await openRow(view, 1)
  await back(view)
  scrolledTo(500)
  await click(view, 'New patient')
  await view.get('input[autocomplete="off"]').setValue('New Person')
  await view.get('input[type="radio"][value="female"]').setValue()
  await view.get('form').trigger('submit')
  await flushPromises()
  const scroll = vi.spyOn(window, 'scrollTo')
  await back(view)
  expect(tab(view).text()).toBe("Today's visits")
  expect(opened(view)).toEqual([])
  startsAtTopOnTheTab(view, scroll)
})

async function pass(ms: number) {
  await vi.advanceTimersByTimeAsync(ms)
  await flushPromises()
}
const focusWindow = async () => {
  window.dispatchEvent(new Event('focus'))
  await flushPromises()
}

test('at midnight in India the date and the list are read again, every night', async () => {
  clock('2026-12-30T18:29:00Z') // 11:59 pm
  const { view, today } = await openToday(seenToday(1))
  nameIn(view, 0).element.focus()
  await pass(59_999)
  expect(today).toHaveBeenCalledTimes(1)
  await pass(1)
  expect(today).toHaveBeenCalledTimes(2)
  expect(caption(view)).toBe(`${NEXT_DATE} · visits at Vasna`)
  expect(view.text()).toContain('No visits today')
  expect(document.activeElement).toBe(tab(view).element)
  await pass(86_400_000)
  expect(today).toHaveBeenCalledTimes(3)
  expect(caption(view)).toBe('Friday, 1 January 2027 · visits at Vasna')
})

test('a window that gets focus on a later day reads again, and on the same day does not', async () => {
  clock()
  const { view, today } = await openToday(seenToday(1))
  await focusWindow()
  expect(today).toHaveBeenCalledTimes(1)
  vi.setSystemTime(new Date('2026-12-31T04:00:00Z')) // the PC slept over midnight
  await focusWindow()
  expect(today).toHaveBeenCalledTimes(2)
  expect(caption(view)).toBe(`${NEXT_DATE} · visits at Vasna`)
})

test("a failed renewal shows neither yesterday's rows nor No visits today", async () => {
  clock()
  const { view, today } = await openToday(seenToday(1))
  today.mockRejectedValueOnce(new AdapterError('internal'))
  vi.setSystemTime(new Date('2026-12-31T04:00:00Z'))
  await focusWindow()
  expect(rows(view)).toHaveLength(0)
  expect(notLoaded(view)).toBe(NO_VISITS)
  expect(view.text()).not.toContain('No visits today')
})

test('a failed renewal takes the notice about the old rows with it', async () => {
  clock()
  const adapter = seenToday(1)
  const { view, today } = await openToday(adapter)
  adapter.saved.visits.push(visit('p1', '2026-12-30T06:30:00.000Z'))
  await arrive(adapter)
  expect(notice(view).exists()).toBe(true)
  today.mockRejectedValueOnce(new AdapterError('internal'))
  vi.setSystemTime(new Date('2026-12-31T04:00:00Z'))
  await focusWindow()
  expect(notLoaded(view)).toBe(NO_VISITS)
  // Refresh would have no rows to read again.
  expect(notice(view).exists()).toBe(false)
})

test('an answer that was on its way over midnight is asked for again', async () => {
  clock('2026-12-30T18:29:00Z')
  const adapter = seenToday(1)
  const late = later<Awaited<ReturnType<MemoryAdapter['listTodaysVisits']>>>()
  const old = await adapter.listTodaysVisits('vasna')
  vi.spyOn(adapter, 'listTodaysVisits').mockReturnValueOnce(late.promise)
  resetHomeState()
  const { view } = await open(adapter)
  await pass(60_000)
  late.answer(old)
  await flushPromises()
  expect(rows(view)).toHaveLength(0)
  expect(caption(view)).toBe(`${NEXT_DATE} · visits at Vasna`)
})

test('midnight reads nothing in All case files, or after Home was left', async () => {
  clock('2026-12-30T18:29:00Z')
  const { view, today, list } = await openToday(seenToday(1))
  await click(view, 'All case files')
  await pass(120_000)
  await focusWindow()
  expect(today).toHaveBeenCalledTimes(1)
  expect(list).toHaveBeenCalledTimes(1)
  await click(view, "Today's visits")
  await click(view, 'New patient')
  today.mockClear()
  await pass(86_400_000)
  await focusWindow()
  expect(today).not.toHaveBeenCalled()
})

test.each(['unknown', 'constructor'])('a synced gender of %s is shown as stored', async (gender) => {
  homeState.tab = 'today'
  const seen = [visit('a', new Date().toISOString())]
  const { view } = await open(new MemoryAdapter({ patients: [{ ...patient(), gender }], visits: seen }))
  expect(view.findAll('tbody td').map((td) => td.text())).toContain(gender)
})
