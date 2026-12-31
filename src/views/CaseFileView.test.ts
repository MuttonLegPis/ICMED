import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RouterView } from 'vue-router'
import { AdapterError, adapterKey, type Patient } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import { homeState, resetHomeState } from '../home-state'
import { createAppRouter } from '../router'
import { useSession } from '../session'
import { runShortcut } from '../shortcuts'
import { useSyncStatus } from '../sync-status'

const { setSession } = useSession()
const { setStatus } = useSyncStatus()
const mounted: { unmount(): void }[] = []

beforeEach(() => {
  setSession({ kind: 'unlocked', clinicId: 'vasna', notice: null })
  setStatus(null)
  resetHomeState()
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
  age: null,
  ageRecordedOn: null,
  phone: '9876543210',
  address: '12 Station Road',
  openedDate: '2026-12-28',
  duplicateCode: false,
  ...changes,
})

const withPatients = (...patients: Patient[]) => new MemoryAdapter({ patients })

async function open(adapter: MemoryAdapter, id = 'a') {
  const router = createAppRouter()
  await router.push({ name: 'patient', params: { id } })
  const view = mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  await flushPromises()
  return { view, router }
}

type View = Awaited<ReturnType<typeof open>>['view']

const back = (view: View) => view.findAll('button').find((b) => b.text() === 'Back to patients')!
const go = async (router: ReturnType<typeof createAppRouter>, id: string) => {
  await router.push({ name: 'patient', params: { id } })
  await flushPromises()
}

test('the frame shows before the answer, with no visits text and no error', async () => {
  const adapter = withPatients()
  vi.spyOn(adapter, 'getPatient').mockReturnValue(new Promise(() => {}))
  const { view } = await open(adapter)
  expect(view.get('header .unit').text()).toBe('Vasna Unit')
  expect(view.get('header').text()).toContain('Synced · just now')
  expect(back(view).exists()).toBe(true)
  expect(view.find('h1').exists()).toBe(false)
  expect(view.get('main').text()).toBe('')
})

test('a loaded case file has its name in focus, then address, registration line and visits', async () => {
  const { view } = await open(withPatients(patient()))
  expect(view.get('h1').text()).toBe('Asha Patel')
  expect(document.activeElement).toBe(view.get('h1').element)
  expect(view.text()).toContain('VAS-0012 · Female · 9876543210')
  expect(view.get('main').text()).toContain('Address')
  expect(view.get('main').text()).toContain('12 Station Road')
  expect(view.get('main').text()).toContain('Registered at Vasna on Monday, 28 December 2026')
  expect(view.get('h2').text()).toBe('Visits')
  expect(view.get('main').text()).toContain('No visits yet')
  expect(view.get('main').text()).toContain('Select New visit to write the first one.')
  expect(view.text()).not.toContain('Duplicate code')
  expect(view.text()).not.toContain('Another patient')
})

test('missing details leave their line out, and No visits yet stays', async () => {
  const bare = patient({ address: null, phone: null, openedDate: null })
  const { view } = await open(withPatients(bare))
  expect(view.text()).toContain('VAS-0012 · Female')
  expect(view.text()).not.toContain('Female ·')
  expect(view.text()).not.toContain('Address')
  expect(view.text()).not.toContain('Registered at')
  expect(view.text()).toContain('No visits yet')
})

test('the address keeps its line break, and markup is shown as text', async () => {
  const { view } = await open(
    withPatients(patient({ fullName: '<b>x</b>', address: 'Line 1\nLine 2 <b>x</b>' })),
  )
  expect(view.get('h1').text()).toBe('<b>x</b>')
  expect(view.get('.address').element.textContent).toBe('Line 1\nLine 2 <b>x</b>')
  expect(view.find('b').exists()).toBe(false)
})

test('two patients with one code each open their own case file, both tagged', async () => {
  const { view, router } = await open(
    withPatients(
      patient({ duplicateCode: true }),
      patient({ id: 'b', fullName: 'Bharat Shah', duplicateCode: true }),
    ),
  )
  for (const [id, name] of [['a', 'Asha Patel'], ['b', 'Bharat Shah']]) {
    await router.push({ name: 'home' })
    await go(router, id)
    expect(view.get('h1').text()).toBe(name)
    expect(view.get('.patient-bar').text()).toContain('VAS-0012 Duplicate code')
    expect(view.get('main').text()).toContain('Another patient also has code VAS-0012.')
  }
})

test('a case file that cannot be read says so and can be left', async () => {
  const adapter = new MemoryAdapter({ errors: { getPatient: new AdapterError('internal') } })
  const { view, router } = await open(adapter)
  expect(view.get('h1').text()).toBe('This case file could not be opened.')
  expect(document.activeElement).toBe(view.get('h1').element)
  expect(view.find('h2').exists()).toBe(false)
  await back(view).trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('home')
})

test('Back to patients opens Home', async () => {
  const { view, router } = await open(withPatients(patient()))
  await back(view).trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('home')
})

test('a late answer for a closed page does not appear on another', async () => {
  const adapter = withPatients()
  let answerA!: (p: Patient) => void
  const read = vi
    .spyOn(adapter, 'getPatient')
    .mockReturnValueOnce(new Promise((resolve) => (answerA = resolve)))
    .mockResolvedValue(patient({ id: 'b', fullName: 'Bharat Shah' }))
  const { view, router } = await open(adapter)
  await router.push({ name: 'home' })
  await go(router, 'b')
  answerA(patient())
  await flushPromises()
  expect(view.get('h1').text()).toBe('Bharat Shah')
  expect(view.text()).not.toContain('Asha Patel')
  expect(read.mock.calls).toEqual([['a'], ['b']])
})

test('the page keeps the bar height clear while it is open', async () => {
  let resized!: () => void
  let watched: Element | undefined
  const disconnect = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized = callback
      }
      observe(target: Element) {
        watched = target
      }
      disconnect = disconnect
    },
  )
  const { view, router } = await open(withPatients(patient()))
  const bar = view.get('.patient-bar').element
  expect(watched).toBe(bar)
  // Sticky only works as a sibling of the content, not inside a wrapper of its own.
  expect(bar.nextElementSibling?.tagName).toBe('MAIN')

  Object.defineProperty(bar, 'offsetHeight', { value: 92 })
  resized()
  const height = () => document.documentElement.style.getPropertyValue('--bar-height')
  expect(height()).toBe('92px')

  await router.push({ name: 'home' })
  await flushPromises()
  expect(disconnect).toHaveBeenCalled()
  expect(height()).toBe('')
})

const edit = (view: View) => view.findAll('button').find((b) => b.text() === 'Edit patient')

test('the bar offers Edit patient once the patient has loaded, and it opens the edit form', async () => {
  const adapter = withPatients(patient())
  let answer!: (p: Patient) => void
  vi.spyOn(adapter, 'getPatient').mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
  const { view, router } = await open(adapter)
  expect(edit(view)).toBeUndefined()
  answer(patient())
  await flushPromises()
  await edit(view)!.trigger('click')
  await flushPromises()
  expect(router.currentRoute.value).toMatchObject({ name: 'patient-edit', params: { id: 'a' } })
  expect(view.get('h1').text()).toBe('Edit patient')
})

test('a case file that cannot be read offers no Edit patient', async () => {
  const adapter = new MemoryAdapter({ errors: { getPatient: new AdapterError('internal') } })
  const { view } = await open(adapter)
  expect(edit(view)).toBeUndefined()
})

const visit = (id: string, day: string, complain: string) => ({
  id,
  patientId: 'a',
  clinicId: 'vadodara' as const,
  visitDate: `2026-12-${day}T05:00:00.000Z`,
  complain,
  treatment: '',
  footnote: '',
})

const twoVisits = () =>
  new MemoryAdapter({ patients: [patient()], visits: [visit('b', '03', 'Second'), visit('a', '01', 'First')] })

/** Records from the other unit were stored: the header reads a higher revision. */
async function arrive(adapter: MemoryAdapter) {
  adapter.syncStatus = { ...adapter.syncStatus, revision: adapter.syncStatus.revision + 1 }
  setStatus(adapter.syncStatus)
  await flushPromises()
}

const notice = (view: View) => view.find('.patient-bar [role="status"]')
const button = (view: View, label: string) => view.findAll('button').find((b) => b.text() === label)!
const click = async (view: View, label: string) => {
  await button(view, label).trigger('click')
  await flushPromises()
}
const headers = (view: View) => view.findAll('button[aria-expanded]')
const cards = (view: View) => view.findAll('article')
const editVisit = async (view: View, day: number) => {
  await view.get(`button[aria-label$="${day} December 2026"]`).trigger('click')
  await flushPromises()
}

test.each([
  ['a changed visit', (a: MemoryAdapter) => (a.saved.visits[0].complain = 'Newer')],
  ['a new visit', (a: MemoryAdapter) => a.saved.visits.push(visit('c', '02', 'Between'))],
  ['a changed patient detail', (a: MemoryAdapter) => (a.saved.patients[0].phone = '9000000000')],
])('%s shows the notice beside Edit patient and changes nothing else', async (_, change) => {
  const adapter = twoVisits()
  const { view } = await open(adapter)
  expect(notice(view).exists()).toBe(false)
  const page = () => view.get('main').html() + view.get('.who').html()
  const before = page()
  change(adapter)
  await arrive(adapter)
  expect(notice(view).text()).toContain('Changes from the other unit')
  expect(notice(view).get('button').text()).toBe('Refresh')
  expect(notice(view).element.nextElementSibling?.textContent?.trim()).toBe('Edit patient')
  expect(page()).toBe(before)
})

test('the same data shows nothing, and a difference that is gone takes the notice away', async () => {
  const adapter = twoVisits()
  const { view } = await open(adapter)
  await arrive(adapter)
  expect(notice(view).exists()).toBe(false)
  adapter.saved.visits[0].complain = 'Newer'
  await arrive(adapter)
  expect(notice(view).exists()).toBe(true)
  adapter.saved.visits[0].complain = 'Second'
  await arrive(adapter)
  expect(notice(view).exists()).toBe(false)
})

test.each<['getPatient' | 'listVisits', (a: MemoryAdapter) => unknown]>([
  ['getPatient', (a) => (a.saved.patients[0].phone = '9000000000')],
  ['listVisits', (a) => (a.saved.visits[0].complain = 'Newer')],
])(
  'a change that arrives during the first %s still shows the notice',
  async (method, change) => {
    const adapter = twoVisits()
    // The first answer is taken before the change and lands after it.
    const real = adapter[method].bind(adapter)
    let land!: () => void
    const held = new Promise<void>((resolve) => (land = resolve))
    vi.spyOn(adapter, method).mockImplementationOnce(async (id: string) => {
      const old = structuredClone(await real(id))
      await held
      return old as never
    })
    const { view } = await open(adapter)
    change(adapter)
    await arrive(adapter)
    land()
    await flushPromises()
    expect(notice(view).text()).toContain('Changes from the other unit')
  },
)

test('a first status with revision 0 starts no extra read', async () => {
  const adapter = twoVisits()
  const read = vi.spyOn(adapter, 'getPatient')
  await open(adapter)
  setStatus(adapter.syncStatus)
  await flushPromises()
  expect(read).toHaveBeenCalledTimes(1)
})

test('a change to the visit being written shows nothing; another changed visit does', async () => {
  const adapter = twoVisits()
  const { view } = await open(adapter)
  await editVisit(view, 3)
  const box = view.get('[role="textbox"]').element
  adapter.saved.visits[0].complain = 'Newer'
  await arrive(adapter)
  expect(notice(view).exists()).toBe(false)
  expect(box.textContent).toBe('Second')
  adapter.saved.visits[1].complain = 'Also newer'
  await arrive(adapter)
  expect(notice(view).exists()).toBe(true)
  expect(box.textContent).toBe('Second')
})

test('Refresh brings everything up to date without scrolling, with focus on the name', async () => {
  const adapter = twoVisits()
  const { view } = await open(adapter)
  await headers(view)[1].trigger('click')
  adapter.saved.patients[0].fullName = 'Asha Shah'
  adapter.saved.visits[0].complain = 'Newer'
  adapter.saved.visits.push(visit('c', '02', 'Between'))
  await arrive(adapter)
  const scroll = vi.spyOn(window, 'scrollTo')
  const intoView = vi.spyOn(Element.prototype, 'scrollIntoView')
  const focus = vi.spyOn(view.get('h1').element as HTMLElement, 'focus')
  await click(view, 'Refresh')
  expect(view.get('h1').text()).toBe('Asha Shah')
  expect(cards(view).map((c) => c.text().match(/Newer|Between|First/)![0])).toEqual(['Newer', 'Between', 'First'])
  expect(headers(view).map((h) => h.attributes('aria-expanded'))).toEqual(['true', 'false', 'true'])
  expect(notice(view).exists()).toBe(false)
  expect(document.activeElement).toBe(view.get('h1').element)
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  expect(scroll).not.toHaveBeenCalled()
  expect(intoView).not.toHaveBeenCalled()
})

test.each(['the card being written', 'an untouched new visit'])('Refresh keeps %s', async (which) => {
  const adapter = twoVisits()
  const { view } = await open(adapter)
  if (which === 'an untouched new visit') await click(view, 'New visit')
  else await editVisit(view, 3)
  const box = view.get('[role="textbox"]').element
  const text = box.textContent
  adapter.saved.visits[1].complain = 'Newer'
  adapter.saved.visits.push(visit('c', '02', 'Between'))
  await arrive(adapter)
  await click(view, 'Refresh')
  expect(view.get('[role="textbox"]').element).toBe(box)
  expect(box.textContent).toBe(text)
  expect(view.text()).toContain('Newer')
  expect(view.text()).toContain('Between')
  expect(notice(view).exists()).toBe(false)
})

test('a failed comparison says so, and the next good one clears it', async () => {
  const adapter = twoVisits()
  const { view } = await open(adapter)
  const read = vi.spyOn(adapter, 'getPatient').mockRejectedValue(new AdapterError('internal'))
  await arrive(adapter)
  expect(notice(view).get('.failed').text()).toBe('Could not refresh. Try again.')
  await click(view, 'Refresh')
  expect(notice(view).get('.failed').text()).toBe('Could not refresh. Try again.')
  read.mockRestore()
  await arrive(adapter)
  expect(notice(view).exists()).toBe(false)
})

test.each(['a comparison', 'Refresh'])('an answer to %s after the page was left does nothing', async (way) => {
  const adapter = twoVisits()
  const { view, router } = await open(adapter)
  if (way === 'Refresh') {
    adapter.saved.visits[0].complain = 'Newer'
    await arrive(adapter)
  }
  let answer!: (p: Patient) => void
  vi.spyOn(adapter, 'getPatient').mockReturnValue(new Promise((resolve) => (answer = resolve)))
  if (way === 'Refresh') await click(view, 'Refresh')
  else await arrive(adapter)
  await router.push({ name: 'home' })
  await flushPromises()
  const focused = document.activeElement
  answer(patient({ fullName: 'Late' }))
  await flushPromises()
  expect(document.activeElement).toBe(focused)
  expect(view.text()).not.toContain('Late')
})

test('No visits yet stays until Refresh', async () => {
  const adapter = withPatients(patient())
  const { view } = await open(adapter)
  adapter.saved.visits.push(visit('c', '02', 'First one'))
  await arrive(adapter)
  expect(view.text()).toContain('No visits yet')
  await click(view, 'Refresh')
  expect(view.text()).not.toContain('No visits yet')
  expect(headers(view).map((h) => h.attributes('aria-expanded'))).toEqual(['false'])
})

test('a long name wraps in the bar, with the whole name in the title', async () => {
  const fullName = 'Asha Patel '.repeat(12).trim()
  const { view } = await open(withPatients(patient({ fullName })))
  expect(view.get('h1').classes()).toContain('name')
  expect(view.get('h1').attributes('title')).toBe(fullName)
})

const deleteButton = (view: View) => view.findAll('button').find((b) => b.text() === 'Delete case file')
const dialog = (view: View) => view.find('[role="dialog"]')

/** Home, then the case file, as the doctor gets there. */
async function openFromHome(adapter: MemoryAdapter) {
  const router = createAppRouter()
  await router.push({ name: 'home' })
  await router.push({ name: 'patient', params: { id: 'a' } })
  const view = mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  await flushPromises()
  return { view, router }
}

test('Delete case file stands below the visits, once the patient has loaded', async () => {
  const adapter = twoVisits()
  let answer!: (p: Patient) => void
  vi.spyOn(adapter, 'getPatient').mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
  const { view } = await open(adapter)
  expect(deleteButton(view)).toBeUndefined()
  answer(patient())
  await flushPromises()
  const main = view.get('main').element
  expect(main.lastElementChild).toBe(deleteButton(view)!.element)
})

test.each([
  ['no visits', () => withPatients(patient())],
  ['visits that could not be read', () => new MemoryAdapter({ patients: [patient()], errors: { listVisits: new AdapterError('internal') } })],
])('Delete case file is offered with %s', async (_, adapter) => {
  const { view } = await open(adapter())
  expect(deleteButton(view)).toBeDefined()
})

test('the question names the patient and the code, with Cancel in focus, and Cancel deletes nothing', async () => {
  const adapter = twoVisits()
  const remove = vi.spyOn(adapter, 'deleteCaseFile')
  const { view, router } = await open(adapter)
  await click(view, 'Delete case file')
  expect(dialog(view).get('h2').text()).toBe('Delete this case file?')
  expect(dialog(view).get('p').text()).toBe(
    'Asha Patel (VAS-0012): the case file and all its visits will move to Trash. You can restore them from there.',
  )
  expect(dialog(view).find('input').exists()).toBe(false)
  expect(document.activeElement?.textContent?.trim()).toBe('Cancel')
  await click(view, 'Cancel')
  expect(dialog(view).exists()).toBe(false)
  expect(remove).not.toHaveBeenCalled()
  expect(router.currentRoute.value.name).toBe('patient')
})

test('typed text is saved before the question opens', async () => {
  const adapter = twoVisits()
  const { view } = await open(adapter)
  await editVisit(view, 3)
  const box = view.get('[role="textbox"]')
  box.element.innerHTML = 'Typed'
  await box.trigger('input')
  await click(view, 'Delete case file')
  expect(adapter.saved.visits[0].complain).toBe('Typed')
  expect(dialog(view).exists()).toBe(true)
})

test('text that cannot be saved opens no question', async () => {
  const adapter = twoVisits()
  const { view } = await open(adapter)
  await editVisit(view, 3)
  vi.spyOn(adapter, 'saveVisit').mockRejectedValue(new AdapterError('internal'))
  const box = view.get('[role="textbox"]')
  box.element.innerHTML = 'Typed'
  await box.trigger('input')
  await click(view, 'Delete case file')
  expect(dialog(view).exists()).toBe(false)
  expect(view.text()).toContain('The visit was not saved.')
})

test('after Delete, Home replaces the page as it was left, with the active tab in focus', async () => {
  Object.assign(homeState, { tab: 'files', unit: 'all', sort: 'name', descending: false, scrollY: 120, openedId: 'a' })
  const adapter = twoVisits()
  const remove = vi.spyOn(adapter, 'deleteCaseFile')
  const save = vi.spyOn(adapter, 'saveVisit')
  const scroll = vi.spyOn(window, 'scrollTo')
  const { view, router } = await openFromHome(adapter)
  await editVisit(view, 3)
  await click(view, 'Delete case file')
  await click(view, 'Delete')
  expect(remove).toHaveBeenCalledExactlyOnceWith('a')
  expect(save).not.toHaveBeenCalled()
  expect(router.currentRoute.value.name).toBe('home')
  expect(homeState).toMatchObject({ tab: 'files', unit: 'all', sort: 'name', descending: false })
  expect(scroll).toHaveBeenLastCalledWith(0, 120)
  expect(document.activeElement?.textContent?.trim()).toBe('All case files')
  router.back()
  await flushPromises()
  expect(router.currentRoute.value.name).not.toBe('patient')
})

test('a delete that fails keeps the question and the page', async () => {
  const adapter = new MemoryAdapter({ patients: [patient()], errors: { deleteCaseFile: new AdapterError('internal') } })
  const { view, router } = await open(adapter)
  await click(view, 'Delete case file')
  await click(view, 'Delete')
  expect(dialog(view).get('[role="alert"]').text()).toBe('Could not delete. Try again.')
  expect(router.currentRoute.value.name).toBe('patient')
})

test('a case file in Trash says so and offers Open Trash', async () => {
  const adapter = twoVisits()
  await adapter.deleteCaseFile('a')
  const { view, router } = await open(adapter)
  expect(view.get('h1').text()).toBe('This case file is in Trash.')
  expect(document.activeElement).toBe(view.get('h1').element)
  expect(back(view).exists()).toBe(true)
  expect(deleteButton(view)).toBeUndefined()
  expect(edit(view)).toBeUndefined()
  await click(view, 'Open Trash')
  expect(router.currentRoute.value.name).toBe('trash')
})

test('a case file that cannot be read offers no Open Trash', async () => {
  const adapter = new MemoryAdapter({ errors: { getPatient: new AdapterError('internal') } })
  const { view } = await open(adapter)
  expect(view.text()).not.toContain('Open Trash')
})

const MOVED = 'Moved to Trash at the other unit'

/** The other unit deletes the open case file, and sync brings it. */
async function deletedElsewhere(adapter: MemoryAdapter) {
  await adapter.deleteCaseFile('a')
  await arrive(adapter)
}

test('a case file deleted at the other unit says so in the bar and changes nothing else', async () => {
  const adapter = twoVisits()
  const { view, router } = await open(adapter)
  adapter.saved.patients[0].phone = '9000000000'
  await arrive(adapter)
  const who = view.get('.who').html()
  const text = view.get('main').text()
  const focused = document.activeElement
  await deletedElsewhere(adapter)
  expect(notice(view).text()).toBe(MOVED)
  expect(edit(view)).toBeUndefined()
  expect(button(view, 'Refresh')).toBeUndefined()
  expect(view.get('.who').html()).toBe(who)
  expect(view.get('main').text()).toBe(text)
  expect(document.activeElement).toBe(focused)
  await click(view, 'Open Trash')
  expect(router.currentRoute.value.name).toBe('trash')
})

test('nothing can be started on a case file in Trash', async () => {
  const adapter = twoVisits()
  const { view, router } = await open(adapter)
  await headers(view)[1].trigger('click')
  await deletedElsewhere(adapter)
  const off = view.findAll('button').filter((b) => b.attributes('disabled') !== undefined)
  expect(off.map((b) => b.text())).toEqual([
    'Print case file',
    'New visit',
    'Edit',
    'Delete',
    'Edit',
    'Delete',
    'Delete case file',
  ])
  const read = vi.spyOn(adapter, 'getPatient')
  runShortcut('new')
  runShortcut('print')
  await flushPromises()
  expect(read).not.toHaveBeenCalled()
  expect(view.find('[role="textbox"]').exists()).toBe(false)
  await back(view).trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('home')
})

test.each(['Refresh', 'Edit', 'New visit'])('%s at the moment the delete has arrived gives the same notice', async (way) => {
  const adapter = twoVisits()
  const { view } = await open(adapter)
  if (way === 'Refresh') {
    adapter.saved.visits[0].complain = 'Newer'
    await arrive(adapter)
  }
  await adapter.deleteCaseFile('a')
  if (way === 'Edit') await editVisit(view, 3)
  else await click(view, way)
  expect(notice(view).text()).toBe(MOVED)
  expect(view.text()).not.toContain('Could not refresh')
  expect(view.find('[role="textbox"]').exists()).toBe(false)
  expect(dialog(view).exists()).toBe(false)
  // The button that was pressed is gone, so focus moves to the name.
  if (way === 'Refresh') expect(document.activeElement).toBe(view.get('h1').element)
})

test('a failed read keeps the Trash notice, and a restore takes it away', async () => {
  const adapter = twoVisits()
  const { view } = await open(adapter)
  await deletedElsewhere(adapter)
  const read = vi.spyOn(adapter, 'getPatient').mockRejectedValue(new AdapterError('internal'))
  await arrive(adapter)
  expect(notice(view).text()).toBe(MOVED)
  read.mockRestore()
  await adapter.restore(adapter.saved.trash['patient:a'].groupId)
  await arrive(adapter)
  expect(notice(view).exists()).toBe(false)
  expect(edit(view)).toBeDefined()
  expect(view.text()).not.toContain('Open Trash')
  expect(view.findAll('button[disabled]')).toHaveLength(0)
  await editVisit(view, 3)
  expect(view.find('[role="textbox"]').exists()).toBe(true)
})

test('patient details saved after the delete are stored, and the page says where they are', async () => {
  const adapter = twoVisits()
  const { view } = await open(adapter)
  await edit(view)!.trigger('click')
  await flushPromises()
  await adapter.deleteCaseFile('a')
  await view.get('input').setValue('Asha Shah')
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(adapter.saved.patients[0].fullName).toBe('Asha Shah')
  expect(view.get('h1').text()).toBe('This case file is in Trash.')
})
