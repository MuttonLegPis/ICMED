import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RouterView } from 'vue-router'
import { AdapterError, adapterKey, type Patient } from '../adapters/DataAdapter'
import { MemoryAdapter, type MemoryData, type MemoryOptions } from '../adapters/memory'
import { istToday } from '../ist-date'
import { createAppRouter } from '../router'
import { useSession } from '../session'
import { useSyncStatus } from '../sync-status'

const { setSession } = useSession()
const { setStatus } = useSyncStatus()
const mounted: { unmount(): void }[] = []

beforeEach(() => {
  setSession({ kind: 'unlocked', clinicId: 'vasna', notice: null })
  setStatus(null)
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
  await press(view, 'Add second visit')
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

async function press(view: View, label: string) {
  // A real click focuses the button, which the dialog remembers as its opener.
  ;(button(view, label).element as HTMLElement).focus()
  await button(view, label).trigger('click')
  await settle()
}

const editOn = async (view: View, date: string) => {
  await view.get(`button[aria-label="Edit visit of ${date}"]`).trigger('click')
  await settle()
}

const openBoxes = (view: View) => boxes(view).map((box) => box.element.textContent)
const inComplain = (view: View) => document.activeElement === boxes(view)[0].element
const dialog = (view: View) => view.find('[role="dialog"]')

const older = () => [
  stored('b', '2026-12-02T05:00:00.000Z', { complain: 'Second', treatment: 'Rest' }),
  stored('a', '2026-12-01T05:00:00.000Z', { complain: 'First' }),
]
const B = 'Wednesday, 2 December 2026'
const A = 'Tuesday, 1 December 2026'

test('Edit puts that card in writing form, and Done with no change writes nothing', async () => {
  const adapter = withPatient({ visits: older() })
  const save = vi.spyOn(adapter, 'saveVisit')
  const { view } = await open(adapter)
  await editOn(view, B)
  expect(openBoxes(view)).toEqual(['Second', 'Rest', ''])
  expect(inComplain(view)).toBe(true)
  expect(button(view, 'Save')).toBeUndefined()
  expect(button(view, 'Cancel')).toBeUndefined()

  await press(view, 'Done')
  await vi.advanceTimersByTimeAsync(5000)
  expect(save).toHaveBeenCalledTimes(0)
  expect(boxes(view)).toHaveLength(0)
  expect(expandedStates(view)).toEqual(['true', 'false'])
  expect(document.activeElement).toBe(headers(view)[0].element)
})

test('editing one visit sends only its id and leaves the other as it was', async () => {
  const adapter = withPatient({ visits: older() })
  const save = vi.spyOn(adapter, 'saveVisit')
  const { view } = await open(adapter)
  const before = view.findAll('article')[0].text()
  await headers(view)[1].trigger('click')
  await editOn(view, A)
  await type(view, 0, 'First, corrected')
  await press(view, 'Done')
  expect(save.mock.calls.map(([input]) => input.id)).toEqual(['a'])
  expect(view.findAll('article')[0].text()).toBe(before)
  expect(view.findAll('article')[1].text()).toContain('First, corrected')
  expect(expandedStates(view)).toEqual(['true', 'true'])
  expect(document.activeElement).toBe(headers(view)[1].element)
})

test('Done moves a new visit to its place by date and time', async () => {
  const later = stored('later', '2999-01-01T05:00:00.000Z', { complain: 'Later' })
  const { view } = await open(withPatient({ visits: [later] }))
  await newVisit(view)
  await type(view, 0, 'Now')
  await press(view, 'Done')
  expect(view.findAll('article')[1].text()).toContain('Now')
  expect(expandedStates(view)).toEqual(['true', 'true'])
  expect(document.activeElement).toBe(headers(view)[1].element)
})

test('Edit on another card saves and closes the open one first', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await headers(view)[1].trigger('click')
  await editOn(view, A)
  await type(view, 0, 'First, corrected')
  await editOn(view, B)
  expect(openBoxes(view)).toEqual(['Second', 'Rest', ''])
  expect(inComplain(view)).toBe(true)
  expect(adapter.saved.visits.find((v) => v.id === 'a')!.complain).toBe('First, corrected')
  expect(view.findAll('article')[1].text()).toContain('First, corrected')
})

test('when the open card cannot be saved, it stays and nothing else opens', async () => {
  const adapter = withPatient({ visits: older() })
  vi.spyOn(adapter, 'saveVisit').mockRejectedValue(new AdapterError('internal'))
  const { view } = await open(adapter)
  await headers(view)[1].trigger('click')
  await editOn(view, A)
  await type(view, 0, 'Not stored')
  await editOn(view, B)
  expect(openBoxes(view)).toEqual(['Not stored', '', ''])
  await newVisit(view)
  expect(openBoxes(view)).toEqual(['Not stored', '', ''])
  expect(view.findAll('article')).toHaveLength(2)
  expect(dialog(view).exists()).toBe(false)
})

test('New visit again on an untouched new visit keeps it and focuses Complain', async () => {
  const { view } = await open(withPatient())
  await newVisit(view)
  const box = boxes(view)[0].element
  ;(button(view, 'Done').element as HTMLElement).focus()
  await newVisit(view)
  expect(view.findAll('article')).toHaveLength(1)
  expect(boxes(view)[0].element).toBe(box)
  expect(document.activeElement).toBe(box)
})

test('two quick clicks on New visit open one card', async () => {
  const { view } = await open(withPatient({ visits: older() }))
  button(view, 'New visit').trigger('click')
  button(view, 'New visit').trigger('click')
  await settle()
  expect(view.findAll('article')).toHaveLength(3)
  expect(boxes(view)).toHaveLength(3)
})

/** 30 December 2026 in India, 11:30. */
function onThe30th() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.setSystemTime('2026-12-30T06:00:00.000Z')
}

const todays = () => [
  stored('late', '2026-12-30T05:00:00.000Z', { clinicId: 'vadodara', complain: 'Other unit' }),
  stored('new', '2026-12-30T04:00:00.000Z', { complain: 'This morning' }),
  stored('old', '2026-12-30T03:00:00.000Z', { complain: 'Earlier' }),
]

test('a visit dated today at this unit makes New visit ask first', async () => {
  onThe30th()
  const { view } = await open(withPatient({ visits: todays() }))
  await press(view, 'New visit')
  expect(dialog(view).get('h2').text()).toBe('There is already a visit today')
  expect(dialog(view).get('p').text()).toBe("Add to today's visit, or write a second one for today?")
  const choices = dialog(view).findAll('button')
  expect(choices.map((b) => b.text())).toEqual(["Edit today's visit", 'Add second visit', "Don't open a visit"])
  expect(choices.map((b) => b.classes()[0])).toEqual(['primary', 'secondary', 'link'])
  expect(document.activeElement).toBe(choices[0].element)
  expect(boxes(view)).toHaveLength(0)
})

test("Edit today's visit opens the newest of today's visits at this unit", async () => {
  onThe30th()
  const { view } = await open(withPatient({ visits: todays() }))
  await press(view, 'New visit')
  await press(view, "Edit today's visit")
  expect(dialog(view).exists()).toBe(false)
  expect(openBoxes(view)).toEqual(['This morning', '', ''])
  expect(inComplain(view)).toBe(true)
  expect(view.findAll('article')).toHaveLength(3)
})

test('Add second visit opens an empty new visit', async () => {
  onThe30th()
  const { view } = await open(withPatient({ visits: todays() }))
  await press(view, 'New visit')
  await press(view, 'Add second visit')
  expect(dialog(view).exists()).toBe(false)
  expect(openBoxes(view)).toEqual(['', '', ''])
  expect(inComplain(view)).toBe(true)
  expect(view.findAll('article')).toHaveLength(4)
})

test.each(["Don't open a visit", 'Escape'])('%s changes nothing and returns to New visit', async (way) => {
  onThe30th()
  const adapter = withPatient({ visits: todays() })
  const save = vi.spyOn(adapter, 'saveVisit')
  const { view } = await open(adapter)
  const before = cardTexts(view)
  await press(view, 'New visit')
  if (way === 'Escape') {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await settle()
  } else await press(view, way)
  expect(dialog(view).exists()).toBe(false)
  expect(cardTexts(view)).toEqual(before)
  expect(save).toHaveBeenCalledTimes(0)
  expect(document.activeElement).toBe(button(view, 'New visit').element)
})

test.each([
  ['the other unit wrote it today', { clinicId: 'vadodara' as const }, '2026-12-30T05:00:00.000Z', false],
  ['the last one here was yesterday in India', {}, '2026-12-29T18:29:59.999Z', false],
  ['it was written at 18:30Z the day before', {}, '2026-12-29T18:30:00.000Z', true],
])('New visit when %s', async (_, fields, date, asks) => {
  onThe30th()
  const { view } = await open(withPatient({ visits: [stored('v', date, fields)] }))
  await press(view, 'New visit')
  expect(dialog(view).exists()).toBe(asks)
  expect(boxes(view)).toHaveLength(asks ? 0 : 3)
})

const dateField = (view: View) => view.get<HTMLInputElement>('input[type="date"]')

test('a card stays where it is while its date changes, and takes its new place on Done', async () => {
  const { view } = await open(withPatient({ visits: older() }))
  await editOn(view, B)
  await dateField(view).setValue('2026-11-01')
  await dateField(view).trigger('blur')
  await settle()
  expect(view.findAll('article')[0].find('[role="textbox"]').exists()).toBe(true)

  await press(view, 'Done')
  expect(cardTexts(view)[1]).toContain('Sunday, 1 November 2026')
  expect(cardTexts(view)[1]).toContain('Second')
  expect(document.activeElement).toBe(headers(view)[1].element)
})

test('a bad date keeps the card open when another card is opened, with focus on the field', async () => {
  const { view } = await open(withPatient({ visits: older() }))
  await headers(view)[1].trigger('click')
  await editOn(view, A)
  await dateField(view).setValue('')
  await editOn(view, B)
  expect(openBoxes(view)).toEqual(['First', '', ''])
  expect(document.activeElement).toBe(dateField(view).element)
  await newVisit(view)
  expect(openBoxes(view)).toEqual(['First', '', ''])
  expect(document.activeElement).toBe(dateField(view).element)
})

// From here on, the other unit writes: straight into the adapter's data, behind the screen's back.
const storedVisit = (adapter: MemoryAdapter, id: string) => adapter.saved.visits.find((v) => v.id === id)!
const failedNotice = (view: View) => view.find('.patient-bar [role="status"] .failed')
const refreshNotice = (view: View) => view.find('.patient-bar [role="status"]')

test('Edit on a card that is out of date opens with the stored text', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  storedVisit(adapter, 'b').complain = 'From Vadodara'
  await editOn(view, B)
  expect(openBoxes(view)).toEqual(['From Vadodara', 'Rest', ''])
})

test("Edit today's visit opens with the stored text", async () => {
  onThe30th()
  const adapter = withPatient({ visits: todays() })
  const { view } = await open(adapter)
  await press(view, 'New visit')
  storedVisit(adapter, 'new').complain = 'Added since'
  await press(view, "Edit today's visit")
  expect(openBoxes(view)).toEqual(['Added since', '', ''])
})

test('New visit asks about a visit that the other PC of this unit wrote today', async () => {
  onThe30th()
  const adapter = withPatient()
  const { view } = await open(adapter)
  adapter.saved.visits.push(stored('v', '2026-12-30T05:00:00.000Z', { complain: 'Other PC' }))
  await press(view, 'New visit')
  expect(dialog(view).exists()).toBe(true)
  expect(boxes(view)).toHaveLength(0)
})

test.each(['New visit', 'Add second visit'])('%s takes the footnote banner and Repeat from the stored visits', async (way) => {
  onThe30th()
  const second = way === 'Add second visit'
  const adapter = withPatient({ visits: second ? [stored('v', '2026-12-30T05:00:00.000Z')] : [] })
  const { view } = await open(adapter)
  const arrive = () =>
    adapter.saved.visits.push(stored('w', '2026-12-29T05:00:00.000Z', { treatment: 'Steam', footnote: 'Call back' }))
  if (!second) arrive()
  await press(view, 'New visit')
  if (second) {
    arrive() // while the question is open
    await press(view, way)
  }
  expect(view.get('.reminder').text()).toContain('Call back')
  expect(view.find('button[aria-label="Repeat last treatment"]').exists()).toBe(true)
})

test('a card closed without typing shows the newer text, and nothing is saved', async () => {
  const adapter = withPatient({ visits: older() })
  const save = vi.spyOn(adapter, 'saveVisit')
  const { view } = await open(adapter)
  await editOn(view, B)
  storedVisit(adapter, 'b').complain = 'Newer words'
  await press(view, 'Done')
  expect(save).toHaveBeenCalledTimes(0)
  expect(view.findAll('article')[0].text()).toContain('Newer words')
  expect(document.activeElement).toBe(headers(view)[0].element)
})

test('a card closed after typing shows the typed text', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await editOn(view, B)
  storedVisit(adapter, 'b').complain = 'Newer words'
  await type(view, 0, 'Typed here')
  await press(view, 'Done')
  expect(view.findAll('article')[0].text()).toContain('Typed here')
  expect(view.text()).not.toContain('Newer words')
})

test('Done replaces only the closed visit; the others wait for Refresh', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await headers(view)[1].trigger('click')
  await editOn(view, B)
  storedVisit(adapter, 'a').complain = 'Changed elsewhere'
  storedVisit(adapter, 'b').complain = 'Newer words'
  await press(view, 'Done')
  expect(view.findAll('article')[0].text()).toContain('Newer words')
  expect(view.findAll('article')[1].text()).toContain('First')
  expect(view.text()).not.toContain('Changed elsewhere')
})

test('the closed card takes no more typing while its visit is read again', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await editOn(view, B)
  vi.spyOn(adapter, 'listVisits').mockReturnValue(new Promise(() => {}))
  await press(view, 'Done')
  expect(boxes(view)).toHaveLength(0)
})

test.each(['Edit', 'New visit'])('when reading fails, %s opens no card and the open one is saved', async (way) => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await headers(view)[1].trigger('click')
  await editOn(view, A)
  await type(view, 0, 'First, corrected')
  const list = vi.spyOn(adapter, 'listVisits').mockRejectedValue(new AdapterError('internal'))
  if (way === 'Edit') await editOn(view, B)
  else await newVisit(view)
  expect(boxes(view)).toHaveLength(0)
  expect(dialog(view).exists()).toBe(false)
  expect(view.findAll('article')).toHaveLength(2)
  expect(storedVisit(adapter, 'a').complain).toBe('First, corrected')
  expect(view.findAll('article')[1].text()).toContain('First, corrected')
  expect(failedNotice(view).text()).toBe('Could not refresh. Try again.')
  expect(button(view, 'Refresh').exists()).toBe(true)

  list.mockRestore()
  await press(view, 'Refresh')
  expect(refreshNotice(view).exists()).toBe(false)
})

test('after Done with a failed read, the saved text stays and the message shows', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await editOn(view, B)
  await type(view, 0, 'Second, corrected')
  vi.spyOn(adapter, 'listVisits').mockRejectedValue(new AdapterError('internal'))
  await press(view, 'Done')
  expect(view.findAll('article')[0].text()).toContain('Second, corrected')
  expect(failedNotice(view).text()).toBe('Could not refresh. Try again.')
  expect(document.activeElement).toBe(headers(view)[0].element)
})

const deleteOn = async (view: View, date: string) => {
  const found = view.get(`button[aria-label="Delete visit of ${date}"]`)
  ;(found.element as HTMLElement).focus()
  await found.trigger('click')
  await settle()
}
const inDialog = (view: View, text: string) => dialog(view).findAll('button').find((b) => b.text() === text)!
async function confirm(view: View) {
  await inDialog(view, 'Delete').trigger('click')
  await settle()
}

test('an open card has Edit, Print, then Delete; a collapsed card and the writing card have no Delete', async () => {
  const { view } = await open(withPatient({ visits: older() }))
  const [open_, closed] = view.findAll('article')
  const actions = open_.findAll('button:not([aria-expanded])')
  expect(actions.map((b) => [b.text(), b.attributes('aria-label')])).toEqual([
    ['Edit', `Edit visit of ${B}`],
    ['Print', `Print visit of ${B}`],
    ['Delete', `Delete visit of ${B}`],
  ])
  expect(actions[2].classes()).toContain('delete')
  expect(closed.findAll('button:not([aria-expanded])')).toHaveLength(0)
  await editOn(view, B)
  expect(view.findAll('article')[0].findAll('button').some((b) => b.text() === 'Delete')).toBe(false)
})

test('Delete asks with the date and the name, and Cancel or Escape gives the focus back', async () => {
  const adapter = withPatient({ visits: older() })
  const remove = vi.spyOn(adapter, 'deleteVisit')
  const { view } = await open(adapter)
  const opener = view.get(`button[aria-label="Delete visit of ${B}"]`).element
  await deleteOn(view, B)
  expect(dialog(view).get('h2').text()).toBe('Delete this visit?')
  expect(dialog(view).get('p').text()).toBe(
    `The visit of ${B} for Asha Patel will move to Trash. You can restore it from there.`,
  )
  expect(dialog(view).findAll('button').map((b) => b.text())).toEqual(['Cancel', 'Delete'])
  expect(inDialog(view, 'Delete').classes()).toContain('destructive')
  expect(document.activeElement).toBe(inDialog(view, 'Cancel').element)

  await inDialog(view, 'Cancel').trigger('click')
  expect(dialog(view).exists()).toBe(false)
  expect(document.activeElement).toBe(opener)

  await deleteOn(view, B)
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  await settle()
  expect(dialog(view).exists()).toBe(false)
  expect(document.activeElement).toBe(opener)
  expect(remove).not.toHaveBeenCalled()
})

test('Delete on another card saves the writing card first and leaves it open', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await headers(view)[1].trigger('click')
  await editOn(view, A)
  await type(view, 0, 'First, corrected')
  await deleteOn(view, B)
  expect(adapter.saved.visits.find((v) => v.id === 'a')!.complain).toBe('First, corrected')
  await confirm(view)
  expect(view.findAll('article')).toHaveLength(1)
  expect(openBoxes(view)).toEqual(['First, corrected', '', ''])
  // The next card is the writing one, so the typing goes on there.
  expect(inComplain(view)).toBe(true)
})

test.each([
  [
    'a save that fails',
    async (view: View, adapter: MemoryAdapter) => {
      vi.spyOn(adapter, 'saveVisit').mockRejectedValue(new AdapterError('internal'))
      await type(view, 0, 'Not stored')
    },
  ],
  ['a bad visit date', (view: View) => view.get('input[type="date"]').setValue('2999-01-01')],
])('after %s no delete dialog opens', async (_, spoil) => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await headers(view)[1].trigger('click')
  await editOn(view, A)
  await spoil(view, adapter)
  await deleteOn(view, B)
  expect(dialog(view).exists()).toBe(false)
  expect(boxes(view)).toHaveLength(3)
  expect(view.findAll('article')).toHaveLength(2)
})

test('while deleting nothing can be pressed, and a failure keeps the dialog with its message', async () => {
  const adapter = withPatient({ visits: older() })
  let fail!: (error: unknown) => void
  vi.spyOn(adapter, 'deleteVisit').mockReturnValue(new Promise((_, reject) => (fail = reject)))
  const { view } = await open(adapter)
  await deleteOn(view, B)
  await confirm(view)
  expect(dialog(view).findAll('button').map((b) => [b.text(), b.attributes('disabled')])).toEqual([
    ['Cancel', ''],
    ['Deleting…', ''],
  ])
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  await settle()
  expect(dialog(view).exists()).toBe(true)

  fail(new AdapterError('internal'))
  await settle()
  expect(dialog(view).get('[role="alert"]').text()).toBe('Could not delete. Try again.')
  expect(inDialog(view, 'Delete').attributes('disabled')).toBeUndefined()
  expect(view.findAll('article')).toHaveLength(2)
})

test('after a delete the focus goes to the next card, else the previous one, else New visit', async () => {
  const visits = [...older(), stored('c', '2026-12-03T05:00:00.000Z', { complain: 'Third' })]
  const C = 'Thursday, 3 December 2026'
  const adapter = withPatient({ visits })
  const { view } = await open(adapter)
  await headers(view)[1].trigger('click')
  await headers(view)[2].trigger('click')

  await deleteOn(view, B)
  await confirm(view)
  expect(dialog(view).exists()).toBe(false)
  expect(cardTexts(view).map((text) => text.match(/Third|First/)![0])).toEqual(['Third', 'First'])
  expect(document.activeElement).toBe(headers(view)[1].element)

  await deleteOn(view, A)
  await confirm(view)
  expect(document.activeElement).toBe(headers(view)[0].element)

  await deleteOn(view, C)
  await confirm(view)
  expect(view.text()).toContain('No visits yet')
  expect(document.activeElement).toBe(button(view, 'New visit').element)
  expect(await adapter.listVisits('a')).toEqual([])
  expect(await adapter.listTrash()).toHaveLength(3)
})

// One visit is deleted at the other unit while the page is open.
const LINE = 'Moved to Trash at the other unit. What you type is still saved, and restoring brings it back.'
const lineOf = (view: View) => view.findAll('.tools [role="status"]').map((s) => s.text())

/** Records from the other unit were stored: the header reads a higher revision. */
async function arrive(adapter: MemoryAdapter) {
  adapter.syncStatus = { ...adapter.syncStatus, revision: adapter.syncStatus.revision + 1 }
  setStatus(adapter.syncStatus)
  await settle()
}

test('the visit being written says it is in Trash, goes on saving, and the line goes with a restore', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await editOn(view, B)
  const box = boxes(view)[0].element as HTMLElement
  box.focus()
  await type(view, 0, 'Second, typed')
  getSelection()!.collapse(box.firstChild, 3)
  await adapter.deleteVisit('b')
  await arrive(adapter)
  expect(lineOf(view)).toEqual([LINE])
  expect(refreshNotice(view).exists()).toBe(false)
  expect(boxes(view)[0].element).toBe(box)
  expect(box.textContent).toBe('Second, typed')
  expect(document.activeElement).toBe(box)
  expect(getSelection()!.anchorOffset).toBe(3)
  await vi.advanceTimersByTimeAsync(1000)
  expect(storedVisit(adapter, 'b').complain).toBe('Second, typed')
  await type(view, 0, 'Second, typed on')
  await vi.advanceTimersByTimeAsync(1000)
  expect(storedVisit(adapter, 'b').complain).toBe('Second, typed on')
  expect(view.get('.status').text()).toBe('Saved')

  await adapter.restore(adapter.saved.trash.b.groupId)
  await arrive(adapter)
  expect(lineOf(view)).toEqual([])
  expect(refreshNotice(view).exists()).toBe(false)
})

test('a new visit that is not stored yet is not taken for a deleted one', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await newVisit(view)
  await arrive(adapter)
  expect(lineOf(view)).toEqual([])
  await type(view, 0, 'Just written')
  const real = adapter.listVisits.bind(adapter)
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  // Answered from before the first save, and only after it.
  vi.spyOn(adapter, 'listVisits').mockImplementationOnce(async (id) => {
    const answer = await real(id)
    await held
    return answer
  })
  await arrive(adapter)
  await vi.advanceTimersByTimeAsync(1000)
  expect(adapter.saved.visits).toHaveLength(3)
  release()
  await settle()
  expect(lineOf(view)).toEqual([])
})

test.each(['after sync said so', 'found by Done itself'])(
  'Done keeps the deleted card until Refresh (%s)',
  async (when) => {
    const adapter = withPatient({ visits: older() })
    const { view } = await open(adapter)
    await editOn(view, B)
    await type(view, 0, 'Second, typed')
    await adapter.deleteVisit('b')
    if (when === 'after sync said so') await arrive(adapter)
    await press(view, 'Done')
    expect(view.findAll('article')).toHaveLength(2)
    expect(view.findAll('article')[0].text()).toContain('Second, typed')
    expect(document.activeElement).toBe(headers(view)[0].element)
    expect(refreshNotice(view).text()).toContain('Changes from the other unit')
    await press(view, 'Refresh')
    expect(view.findAll('article')).toHaveLength(1)
    expect(refreshNotice(view).exists()).toBe(false)
  },
)

test('Edit on a card that is gone removes it and focuses New visit', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await adapter.deleteVisit('b')
  await editOn(view, B)
  expect(boxes(view)).toHaveLength(0)
  expect(view.findAll('article')).toHaveLength(1)
  expect(document.activeElement).toBe(button(view, 'New visit').element)
})

test("Edit today's visit on a visit that is gone opens no card, and New visit still works", async () => {
  onThe30th()
  const adapter = withPatient({ visits: todays() })
  const { view } = await open(adapter)
  await press(view, 'New visit')
  await adapter.deleteVisit('new')
  await press(view, "Edit today's visit")
  expect(boxes(view)).toHaveLength(0)
  expect(view.findAll('article')).toHaveLength(2)
  expect(document.activeElement).toBe(button(view, 'New visit').element)
  await press(view, 'New visit')
  expect(dialog(view).exists()).toBe(true)
})

test('Delete on a card that is in Trash already removes it', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await editOn(view, B)
  await adapter.deleteVisit('b')
  await press(view, 'Done')
  await deleteOn(view, B)
  await confirm(view)
  expect(dialog(view).exists()).toBe(false)
  expect(view.findAll('article')).toHaveLength(1)
})

test('a deleted visit that is not being written shows the Refresh notice only', async () => {
  const adapter = withPatient({ visits: older() })
  const { view } = await open(adapter)
  await headers(view)[1].trigger('click')
  await editOn(view, A)
  await adapter.deleteVisit('b')
  await arrive(adapter)
  expect(refreshNotice(view).text()).toContain('Changes from the other unit')
  expect(lineOf(view)).toEqual([])
})

test('the footnote banner and Repeat drop a visit that Refresh took away', async () => {
  const visits = [stored('w', '2026-12-01T05:00:00.000Z', { treatment: 'Steam', footnote: 'Call back' })]
  const adapter = withPatient({ visits })
  const { view } = await open(adapter)
  await newVisit(view)
  expect(view.find('.reminder').exists()).toBe(true)
  await adapter.deleteVisit('w')
  await arrive(adapter)
  await press(view, 'Refresh')
  expect(view.find('.reminder').exists()).toBe(false)
  expect(view.find('button[aria-label="Repeat last treatment"]').exists()).toBe(false)
})
