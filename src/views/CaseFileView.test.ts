import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RouterView } from 'vue-router'
import { AdapterError, adapterKey, type Patient } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import { createAppRouter } from '../router'
import { useSession } from '../session'

const { setSession } = useSession()
const mounted: { unmount(): void }[] = []

beforeEach(() => setSession({ kind: 'unlocked', clinicId: 'vasna', notice: null }))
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
