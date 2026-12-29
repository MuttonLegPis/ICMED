import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RouterView } from 'vue-router'
import { AdapterError, adapterKey, type Patient } from '../adapters/DataAdapter'
import { MemoryAdapter, type MemoryData, type MemoryOptions } from '../adapters/memory'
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

const stored = (id: string, visitDate: string, fields: Partial<MemoryData['visits'][number]> = {}) => ({
  id,
  patientId: 'a',
  clinicId: 'vasna' as const,
  visitDate,
  complain: '',
  treatment: '',
  footnote: '',
  ...fields,
})

const headers = (view: View) => view.findAll('button[aria-expanded]')
const expandedStates = (view: View) => headers(view).map((h) => h.attributes('aria-expanded'))
const cardTexts = (view: View) => view.findAll('article').map((card) => card.text())

test('visits are listed newest first, the newest open, and each card opens on its own', async () => {
  const visits = [
    stored('b', '2026-12-02T05:00:00.000Z', { complain: 'Middle' }),
    stored('c', '2026-12-03T05:00:00.000Z', { complain: 'Newest' }),
    stored('a', '2026-12-01T05:00:00.000Z', { complain: 'Oldest' }),
  ]
  const { view } = await open(withPatient({ visits }))
  expect(cardTexts(view).map((text) => text.match(/Newest|Middle|Oldest/)![0])).toEqual(['Newest', 'Middle', 'Oldest'])
  expect(expandedStates(view)).toEqual(['true', 'false', 'false'])

  await headers(view)[2].trigger('click')
  expect(expandedStates(view)).toEqual(['true', 'false', 'true'])
  await headers(view)[0].trigger('click')
  expect(expandedStates(view)).toEqual(['false', 'false', 'true'])
})

test('a card header has the India date, the unit that wrote it and Show or Hide, without a time', async () => {
  const visits = [stored('v', '2026-11-30T19:00:00.000Z', { clinicId: 'vadodara' })]
  const { view } = await open(withPatient({ visits }))
  const header = view.get('h3 > button[aria-expanded]')
  expect(header.text()).toContain('Tuesday, 1 December 2026 Vadodara')
  expect(header.text()).not.toMatch(/\d:\d\d/)
  const toggle = header.get('[aria-hidden="true"]')
  expect(toggle.text()).toBe('Hide')
  await header.trigger('click')
  expect(toggle.text()).toBe('Show')
})

test.each([
  [
    { complain: '<div>Cough</div><div>at night</div>', treatment: 'Rest<ul><li>fluids</li><li>steam</li></ul>', footnote: 'x' },
    ['Complain: Cough at night', 'Treatment: Rest fluids steam'],
  ],
  [{ treatment: 'Rest<br>well', complain: '<div><br></div>' }, ['Treatment: Rest well']],
  [{ footnote: 'Call back' }, ['No complain or treatment written']],
  [{}, ['No notes written']],
])('a collapsed card previews %j', async (fields, lines) => {
  const { view } = await open(withPatient({ visits: [stored('v', '2026-12-01T05:00:00.000Z', fields)] }))
  await headers(view)[0].trigger('click')
  expect(view.findAll('article p').map((p) => p.text())).toEqual(lines)
  expect(view.find('.rich-text').exists()).toBe(false)
  expect(button(view, 'Edit')).toBeUndefined()
})

test('an expanded card shows the formatted text, without empty sections and with nothing to type in', async () => {
  const visits = [
    stored('b', '2026-12-02T05:00:00.000Z', { complain: '<b>Cough</b>', footnote: '<ul><li>Call</li></ul>' }),
    stored('a', '2026-12-01T05:00:00.000Z'),
  ]
  const { view } = await open(withPatient({ visits }))
  await headers(view)[1].trigger('click')
  const [full, empty] = view.findAll('article')
  expect(full.findAll('.label').map((p) => p.text())).toEqual(['Complain', 'Footnote'])
  expect(full.findAll('.rich-text').map((el) => el.element.innerHTML)).toEqual(['<b>Cough</b>', '<ul><li>Call</li></ul>'])
  expect(empty.text()).toContain('No notes written')
  expect(empty.find('.label').exists()).toBe(false)
  expect(view.find('[contenteditable]').exists()).toBe(false)
  expect(full.get('button.secondary').attributes('aria-label')).toBe('Edit visit of Wednesday, 2 December 2026')
})

test('hostile markup shows as text, without attributes, in the preview and in the section', async () => {
  const complain = '<b onclick="x()" style="color:red">Bold</b><script>alert(1)</script><img src="x" onerror="x()">'
  const { view } = await open(withPatient({ visits: [stored('v', '2026-12-01T05:00:00.000Z', { complain })] }))
  expect(view.get('.rich-text').element.innerHTML).toBe('<b>Bold</b>')
  await headers(view)[0].trigger('click')
  const preview = view.get('article p')
  expect(preview.text()).toBe('Complain: Bold')
  expect(view.find('article script, article img, article [onclick], article [style]').exists()).toBe(false)
})

test('all of 60 visits are listed', async () => {
  const visits = Array.from({ length: 60 }, (_, i) => stored(`v${i}`, new Date(Date.UTC(2026, 0, i + 1)).toISOString()))
  const { view } = await open(withPatient({ visits }))
  expect(view.findAll('article')).toHaveLength(60)
})

test('before the answer the section has its heading and nothing else', async () => {
  const adapter = withPatient()
  vi.spyOn(adapter, 'listVisits').mockReturnValue(new Promise(() => {}))
  const { view } = await open(adapter)
  expect(view.get('section').text()).toBe('Visits')
  expect(view.find('section button').exists()).toBe(false)
})

test('a failed load is tried again, and focus goes to the heading or back to Try again', async () => {
  const adapter = withPatient({ visits: [stored('v', '2026-12-01T05:00:00.000Z', { complain: 'Cough' })] })
  const list = vi.spyOn(adapter, 'listVisits').mockRejectedValue(new AdapterError('internal'))
  const { view } = await open(adapter)
  expect(view.get('section [role="alert"]').text()).toBe('Could not load visits.')

  await button(view, 'Try again').trigger('click')
  await settle()
  expect(document.activeElement).toBe(button(view, 'Try again').element)

  list.mockRestore()
  await button(view, 'Try again').trigger('click')
  await settle()
  expect(view.text()).toContain('Cough')
  expect(expandedStates(view)).toEqual(['true'])
  expect(view.text()).not.toContain('Could not load visits.')
  expect(document.activeElement).toBe(view.get('section h2').element)
})

test('an answer that arrives after the page was left does nothing', async () => {
  const adapter = withPatient()
  let answer!: (visits: []) => void
  vi.spyOn(adapter, 'listVisits').mockReturnValue(new Promise((resolve) => (answer = resolve)))
  const { view, router } = await open(adapter)
  await button(view, 'Back to patients').trigger('click')
  await settle()
  const focused = document.activeElement
  answer([])
  await settle()
  expect(router.currentRoute.value.name).toBe('home')
  expect(document.activeElement).toBe(focused)
  expect(view.text()).not.toContain('No visits yet')
})
