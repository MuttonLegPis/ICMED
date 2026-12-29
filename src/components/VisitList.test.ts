import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RouterView } from 'vue-router'
import { AdapterError, adapterKey, type Patient } from '../adapters/DataAdapter'
import { MemoryAdapter, type MemoryOptions } from '../adapters/memory'
import { istToday } from '../ist-date'
import { createAppRouter } from '../router'
import { useSession } from '../session'

const { setSession } = useSession()
const mounted: { unmount(): void }[] = []

beforeEach(() => {
  setSession({ kind: 'unlocked', clinicId: 'vasna', notice: null })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const patient: Patient = {
  id: 'a',
  clinicId: 'vasna',
  patientCode: 'VAS-0012',
  fullName: 'Asha Patel',
  gender: 'female',
  age: null,
  ageRecordedOn: null,
  phone: null,
  address: null,
  openedDate: null,
  duplicateCode: false,
}

const withPatient = (options: MemoryOptions = {}) => new MemoryAdapter({ patients: [patient], ...options })

// flushPromises waits on setTimeout, which is faked here.
const settle = async () => {
  await vi.advanceTimersByTimeAsync(0)
}

async function open(adapter: MemoryAdapter) {
  const router = createAppRouter()
  await router.push({ name: 'patient', params: { id: 'a' } })
  const view = mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  await settle()
  return { view, router }
}

type View = Awaited<ReturnType<typeof open>>['view']

const button = (view: View, label: string) => view.findAll('button').find((b) => b.text() === label)!
const boxes = (view: View) => view.findAll('[role="textbox"]')
const label = (view: View, box: ReturnType<typeof boxes>[number]) =>
  view.get(`#${box.attributes('aria-labelledby')}`).text()

async function type(view: View, at: number, html: string) {
  const box = boxes(view)[at]
  box.element.innerHTML = html
  await box.trigger('input')
}

async function newVisit(view: View) {
  await button(view, 'New visit').trigger('click')
  await settle()
}

test('New visit shows three labelled boxes, focuses Complain and stores nothing', async () => {
  const adapter = withPatient()
  const save = vi.spyOn(adapter, 'saveVisit')
  const { view } = await open(adapter)
  await newVisit(view)
  expect(boxes(view).map((box) => label(view, box))).toEqual(['Complain', 'Treatment', 'Footnote'])
  expect(document.activeElement).toBe(boxes(view)[0].element)
  expect(view.text()).not.toContain('No visits yet')
  expect(view.text()).not.toContain('Saving')
  await vi.advanceTimersByTimeAsync(5000)
  expect(save).toHaveBeenCalledTimes(0)
})

test('spaces and formatting around no text are not stored, and Done removes the visit', async () => {
  const adapter = withPatient()
  const save = vi.spyOn(adapter, 'saveVisit')
  const { view } = await open(adapter)
  await newVisit(view)
  await type(view, 0, '<div><b> &nbsp;</b><br></div>')
  await vi.advanceTimersByTimeAsync(1000)
  await button(view, 'Done').trigger('click')
  await settle()
  expect(save).toHaveBeenCalledTimes(0)
  expect(boxes(view)).toHaveLength(0)
  expect(view.text()).toContain('No visits yet')
  expect(document.activeElement).toBe(button(view, 'New visit').element)
})

test('typed text is sent within 1 second, with the India date and no unit, and is there again', async () => {
  const adapter = withPatient()
  const save = vi.spyOn(adapter, 'saveVisit')
  const { view } = await open(adapter)
  await newVisit(view)
  await type(view, 0, 'Invented cough')
  expect(view.text()).toContain('Saving…')
  await vi.advanceTimersByTimeAsync(600)
  await type(view, 0, 'Invented cough and cold')
  await vi.advanceTimersByTimeAsync(400)
  expect(save.mock.calls).toEqual([
    [
      {
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        patientId: 'a',
        date: istToday(),
        complain: 'Invented cough and cold',
        treatment: '',
        footnote: '',
      },
    ],
  ])
  expect(view.text()).toContain('Saved')
  // The same card stays, with the text still in its box.
  expect(boxes(view)[0].element.textContent).toBe('Invented cough and cold')

  mounted.splice(0).forEach((w) => w.unmount())
  const again = await open(new MemoryAdapter(adapter.saved))
  expect(again.view.text()).toContain('Invented cough and cold')
  expect(boxes(again.view)).toHaveLength(0)
})

test('text removed from a stored visit is saved as empty, in the same row', async () => {
  const adapter = withPatient()
  const { view } = await open(adapter)
  await newVisit(view)
  await type(view, 1, 'Rest')
  await vi.advanceTimersByTimeAsync(1000)
  await type(view, 1, '<br>')
  await vi.advanceTimersByTimeAsync(1000)
  expect(adapter.saved.visits).toMatchObject([{ treatment: '' }])
})

test('a failed save keeps the text, holds the page and is tried again on the next change', async () => {
  const adapter = withPatient()
  const save = vi.spyOn(adapter, 'saveVisit').mockRejectedValue(new AdapterError('internal'))
  const { view, router } = await open(adapter)
  await newVisit(view)
  await type(view, 0, 'Fever')
  await vi.advanceTimersByTimeAsync(1000)
  expect(view.text()).toContain('Not saved')
  expect(view.get('[role="alert"]').text()).toBe(
    'The visit was not saved. Your text is still on screen. Try again.',
  )
  await button(view, 'Done').trigger('click')
  await settle()
  expect(boxes(view)[0].element.textContent).toBe('Fever')
  await button(view, 'Back to patients').trigger('click')
  await settle()
  expect(router.currentRoute.value.name).toBe('patient')

  save.mockRestore()
  await type(view, 0, 'Fever since Monday')
  await vi.advanceTimersByTimeAsync(1000)
  expect(view.find('[role="alert"]').exists()).toBe(false)
  expect(view.text()).toContain('Saved')
})

test('leaving saves at once, and a locked app is not held', async () => {
  const adapter = withPatient()
  const { view, router } = await open(adapter)
  await newVisit(view)
  await type(view, 0, 'Headache')
  await button(view, 'Back to patients').trigger('click')
  await settle()
  expect(router.currentRoute.value.name).toBe('home')
  expect(adapter.saved.visits).toMatchObject([{ complain: 'Headache' }])

  const locked = await open(withPatient({ errors: { saveVisit: new AdapterError('internal') } }))
  await newVisit(locked.view)
  await type(locked.view, 0, 'Nausea')
  setSession({ kind: 'locked', clinicId: 'vasna' })
  await locked.router.push({ name: 'login' })
  expect(locked.router.currentRoute.value.name).toBe('login')
})

test('a second New visit on one day is a second card, and the first is read-only', async () => {
  const adapter = withPatient()
  const { view } = await open(adapter)
  await newVisit(view)
  await type(view, 0, 'First')
  await newVisit(view)
  expect(boxes(view)).toHaveLength(3)
  expect(view.findAll('article')).toHaveLength(2)
  expect(view.findAll('article')[1].text()).toContain('First')
  expect(adapter.saved.visits).toHaveLength(1)
})

test('stored markup is shown through the sanitizer', async () => {
  const stored = {
    id: 'v',
    patientId: 'a',
    clinicId: 'vadodara' as const,
    visitDate: '2026-12-01T05:00:00.000Z',
    complain: '<b onclick="x()">Bold</b><img src="x" onerror="x()">',
    treatment: '',
    footnote: '',
  }
  const { view } = await open(withPatient({ visits: [stored] }))
  const card = view.get('article')
  expect(card.text()).toContain('Tuesday, 1 December 2026 Vadodara')
  expect(card.get('.rich-text').element.innerHTML).toBe('<b>Bold</b>')
  expect(card.text()).not.toContain('Treatment')
})

test('visits that cannot be read offer no New visit', async () => {
  const { view } = await open(withPatient({ errors: { listVisits: new AdapterError('internal') } }))
  expect(view.text()).toContain('Could not load visits.')
  expect(button(view, 'New visit')).toBeUndefined()
  expect(view.text()).not.toContain('No visits yet')
})
