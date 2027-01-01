import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { nextTick } from 'vue'
import { RouterView } from 'vue-router'
import { AdapterError, adapterKey, type Patient, type Visit, type VisitInput } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import { mayClose } from '../before-close'
import { createAppRouter } from '../router'
import { istToday } from '../ist-date'
import { useSession } from '../session'
import { runShortcut } from '../shortcuts'
import { useSyncStatus } from '../sync-status'

const { setSession } = useSession()
const { setStatus } = useSyncStatus()
const mounted: { unmount(): void }[] = []

beforeEach(() => {
  setSession({ kind: 'unlocked', clinicId: 'vasna', notice: null })
  setStatus(null)
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  vi.unstubAllGlobals()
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

// Mounts the case file and opens the writing card: a new visit, or an old one with "Edit".
async function open(adapter = new MemoryAdapter({ patients: [patient] }), start = 'New visit') {
  const router = createAppRouter()
  await router.push({ name: 'patient', params: { id: 'a' } })
  const view = mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  await flushPromises()
  await view.findAll('button').find((b) => b.text() === start)!.trigger('click')
  await flushPromises()
  const button = (label: string) => view.findAll('button').find((b) => b.text() === label)!
  const [complain, treatment, footnote] = view.findAll('[role="textbox"]').map((b) => b.element as HTMLElement)
  return { view, router, adapter, button, complain, treatment, footnote }
}

const TOOLS = [
  ['Bold', 'bold'],
  ['Italic', 'italic'],
  ['Underline', 'underline'],
  ['Bullet list', 'insertUnorderedList'],
]

// Each command with the element that had focus when it ran.
function commands() {
  const ran: [string, Element | null][] = []
  vi.spyOn(document, 'execCommand').mockImplementation((command) => {
    ran.push([command, document.activeElement])
    return true
  })
  return ran
}

test('each button runs its command on Complain when no box had focus', async () => {
  const { button, complain } = await open()
  const ran = commands()
  complain.blur()
  for (const [label, command] of TOOLS) {
    await button(label).trigger('click')
    expect(ran.at(-1)).toEqual([command, complain])
  }
})

test('each button runs its command on the box that last had focus', async () => {
  const { button, treatment } = await open()
  const ran = commands()
  for (const [label, command] of TOOLS) {
    treatment.focus()
    button(label).element.focus()
    await button(label).trigger('click')
    expect(ran.at(-1)).toEqual([command, treatment])
  }
})

test('pressing the mouse on a button leaves focus in the box', async () => {
  const { button } = await open()
  for (const [label] of TOOLS) {
    const press = new MouseEvent('mousedown', { cancelable: true, bubbles: true })
    button(label).element.dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
  }
})

test('from the keyboard, the box gets its selection back before the command', async () => {
  const { button, treatment } = await open()
  treatment.innerHTML = 'one two'
  treatment.focus()
  getSelection()!.setBaseAndExtent(treatment.firstChild!, 4, treatment.firstChild!, 7)
  button('Bold').element.focus()
  getSelection()!.removeAllRanges()
  let selected = ''
  vi.spyOn(document, 'execCommand').mockImplementation(() => {
    selected = getSelection()!.toString()
    return true
  })
  await button('Bold').trigger('click')
  expect(selected).toBe('two')
  expect(document.activeElement).toBe(treatment)
})

test('aria-pressed follows the caret while it is in one of the boxes', async () => {
  const { view, button, footnote } = await open()
  const state = vi.spyOn(document, 'queryCommandState').mockImplementation((command) => command === 'bold')
  const pressed = () => TOOLS.map(([label]) => button(label).attributes('aria-pressed'))
  const caretIn = async (node: Node) => {
    getSelection()!.collapse(node, 0)
    document.dispatchEvent(new Event('selectionchange'))
    await nextTick()
  }
  await caretIn(footnote)
  expect(pressed()).toEqual(['true', 'false', 'false', 'false'])
  state.mockReturnValue(true)
  await caretIn(view.get('h1').element)
  expect(pressed()).toEqual(['true', 'false', 'false', 'false'])
})

test('the toolbar is a labelled group, and tab order is the date, the buttons, Done, then the boxes', async () => {
  const { view } = await open()
  const group = view.get('[role="group"]')
  expect(group.attributes('aria-label')).toBe('Formatting')
  expect(group.findAll('button')).toHaveLength(4)
  const order = view
    .get('article')
    .findAll('input, button, [contenteditable]')
    .map((el) => {
      if (el.element.tagName === 'INPUT') return view.get(`label[for="${el.attributes('id')}"]`).text()
      return el.text() || view.get(`#${el.attributes('aria-labelledby')}`).text()
    })
  expect(order).toEqual(['Visit date', 'Bold', 'Italic', 'Underline', 'Bullet list', 'Print', 'Done', 'Complain', 'Treatment', 'Footnote'])
})

test('the tool row height is written while the card is open', async () => {
  const watched = new Map<Element, () => void>()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private callback: () => void) {}
      observe(target: Element) {
        watched.set(target, this.callback)
      }
      disconnect() {}
    },
  )
  const { view, button } = await open()
  const row = view.get('.tools').element
  Object.defineProperty(row, 'offsetHeight', { value: 57 })
  watched.get(row)!()
  const height = () => document.documentElement.style.getPropertyValue('--toolbar-height')
  expect(height()).toBe('57px')
  await button('Done').trigger('click')
  await flushPromises()
  expect(height()).toBe('')
})

test('opening a new visit scrolls the card to the top and focuses Complain', async () => {
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
  const focus = vi.spyOn(HTMLElement.prototype, 'focus')
  const { view, complain } = await open()
  expect(scroll.mock.contexts).toEqual([view.get('article').element])
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
  expect(document.activeElement).toBe(complain)
})

// jsdom has no clipboard classes, so the event carries a plain object.
function paste(box: HTMLElement, data: Record<string, string>) {
  const event = new Event('paste', { cancelable: true, bubbles: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: (type: string) => data[type] ?? '' } })
  box.dispatchEvent(event)
  return event
}

function inserted() {
  const run = vi.spyOn(document, 'execCommand').mockReturnValue(true)
  return () => run.mock.calls.map(([command, , value]) => [command, value])
}

const TOO_LONG = 'That text is too long for this box, so it was not added.'

test('pasted HTML goes in through the sanitizer', async () => {
  const { complain } = await open()
  const calls = inserted()
  const event = paste(complain, {
    'text/html': '<span style="font-weight:700;color:red" onclick="x()">Bold</span><img src="https://x.invalid/a"><script>x()</script>',
    'text/plain': 'Bold',
  })
  expect(event.defaultPrevented).toBe(true)
  expect(calls()).toEqual([['insertHTML', '<b>Bold</b>']])
})

test('text without HTML goes in as text', async () => {
  const { treatment } = await open()
  const calls = inserted()
  expect(paste(treatment, { 'text/plain': '<b>not bold</b>' }).defaultPrevented).toBe(true)
  expect(calls()).toEqual([['insertText', '<b>not bold</b>']])
})

test('an image, or nothing usable, inserts nothing', async () => {
  const { complain } = await open()
  const calls = inserted()
  const clipboards: Record<string, string>[] = [
    {},
    { 'image/png': 'bytes' },
    { 'text/html': '<html><body>\r\n<p><img src="x"></p>\r\n</body></html>' },
  ]
  for (const data of clipboards) expect(paste(complain, data).defaultPrevented).toBe(true)
  expect(calls()).toEqual([])
})

test('a paste up to 100,000 characters is added, and one more is refused under that box only', async () => {
  const { view, adapter, complain, footnote } = await open()
  const save = vi.spyOn(adapter, 'saveVisit')
  const calls = inserted()
  complain.innerHTML = '<b>x</b>' // 8 characters of stored HTML
  paste(complain, { 'text/html': 'a'.repeat(99_992) })
  expect(calls()).toHaveLength(1)
  expect(view.find('[role="alert"]').exists()).toBe(false)

  paste(complain, { 'text/html': 'a'.repeat(99_993) })
  await nextTick()
  expect(calls()).toHaveLength(1)
  const alerts = view.findAll('[role="alert"]')
  expect(alerts.map((a) => a.text())).toEqual([TOO_LONG])
  expect(alerts[0].element.previousElementSibling).toBe(complain)
  expect(view.text()).not.toContain('Saving')
  expect(save).toHaveBeenCalledTimes(0)

  // A change elsewhere leaves it, a change in this box removes it.
  footnote.dispatchEvent(new Event('input'))
  await nextTick()
  expect(view.find('[role="alert"]').exists()).toBe(true)
  complain.dispatchEvent(new Event('input'))
  await nextTick()
  expect(view.find('[role="alert"]').exists()).toBe(false)
})

test('plain text is measured as it will be stored', async () => {
  const { view, complain } = await open()
  const calls = inserted()
  paste(complain, { 'text/plain': '<'.repeat(30_000) }) // 4 characters each once stored
  await nextTick()
  expect(calls()).toEqual([])
  expect(view.get('[role="alert"]').text()).toBe(TOO_LONG)
})

test('a drop inserts nothing', async () => {
  const { complain } = await open()
  const calls = inserted()
  const drop = new Event('drop', { cancelable: true, bubbles: true })
  complain.dispatchEvent(drop)
  expect(drop.defaultPrevented).toBe(true)
  expect(calls()).toEqual([])
})

// Saving. Timers are faked only after the page is up.
function type(box: HTMLElement, html: string) {
  box.innerHTML = html
  box.dispatchEvent(new Event('input'))
}

const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms)

async function writing(adapter?: MemoryAdapter) {
  const page = await open(adapter)
  vi.useFakeTimers()
  return page
}

// Opens a stored visit with Edit.
async function editing(stored: Partial<Visit> = {}) {
  const visit = { id: 'v', clinicId: 'vasna' as const, visitDate: '2026-01-02T05:00:00.000Z', complain: 'old', treatment: '', footnote: '' }
  const adapter = new MemoryAdapter({ patients: [patient], visits: [{ ...visit, ...stored, patientId: 'a' }] })
  const page = await open(adapter, 'Edit')
  vi.useFakeTimers()
  return page
}

// saveVisit calls that wait until the test answers them.
function held(adapter: MemoryAdapter) {
  const real = adapter.saveVisit.bind(adapter)
  const calls: { input: VisitInput; ok(): Promise<unknown>; fail(): Promise<unknown> }[] = []
  vi.spyOn(adapter, 'saveVisit').mockImplementation(
    (input) =>
      new Promise((resolve, reject) =>
        calls.push({
          input,
          ok: () => (real(input).then(resolve), wait()),
          fail: () => (reject(new AdapterError('internal')), wait()),
        }),
      ),
  )
  return calls
}

const failing = (adapter: MemoryAdapter) =>
  vi.spyOn(adapter, 'saveVisit').mockRejectedValue(new AdapterError('internal'))

const statusOf = (view: VueWrapper) => view.get('.status').text()
const alertsOf = (view: VueWrapper) => view.findAll('[role="alert"]').map((a) => a.text())

test('typing without a pause is saved every second, each time with the newest text', async () => {
  const { adapter, complain } = await writing()
  const save = vi.spyOn(adapter, 'saveVisit')
  for (let i = 0; i < 25; i++) {
    type(complain, `t${i}`)
    await wait(200)
  }
  expect(save.mock.calls.map(([input]) => input.complain)).toEqual(['t4', 't9', 't14', 't19', 't24'])
})

test('three changes within one second make one save', async () => {
  const { adapter, complain } = await writing()
  const save = vi.spyOn(adapter, 'saveVisit')
  for (const text of ['a', 'ab', 'abc']) {
    type(complain, text)
    await wait(300)
  }
  await wait(5000)
  expect(save.mock.calls.map(([input]) => input.complain)).toEqual(['abc'])
})

test('one save at a time: text typed during a save goes into the next one, and "Saved" waits for it', async () => {
  const { view, adapter, complain } = await writing()
  const calls = held(adapter)
  type(complain, 'a')
  await wait(1000)
  type(complain, 'ab')
  await wait(1500)
  type(complain, 'abc')
  await wait(1500)
  expect(calls).toHaveLength(1)
  await calls[0].ok()
  expect(calls.map((c) => c.input.complain)).toEqual(['a', 'abc'])
  expect(statusOf(view)).toBe('Saving…')
  await calls[1].ok()
  expect(calls).toHaveLength(2)
  expect(statusOf(view)).toBe('Saved')
})

test('leaving a box, the window losing focus and the page being hidden save at once, only when unsaved', async () => {
  const { adapter, complain } = await writing()
  const save = vi.spyOn(adapter, 'saveVisit')
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  const events = [
    () => complain.dispatchEvent(new FocusEvent('focusout', { bubbles: true })),
    () => window.dispatchEvent(new Event('blur')),
    () => document.dispatchEvent(new Event('visibilitychange')),
  ]
  for (const [i, happen] of events.entries()) {
    happen()
    await wait()
    expect(save).toHaveBeenCalledTimes(i)
    type(complain, `text ${i}`)
    happen()
    await wait()
    expect(save).toHaveBeenCalledTimes(i + 1)
  }
})

test('a visit edited with nothing changed writes nothing, and a word typed and deleted writes the old text back once', async () => {
  const { adapter, complain } = await editing({ complain: '<strong>old</strong>' })
  const save = vi.spyOn(adapter, 'saveVisit')
  type(complain, complain.innerHTML)
  await wait(1000)
  window.dispatchEvent(new Event('blur'))
  await wait(1000)
  expect(save).not.toHaveBeenCalled()
  type(complain, '<b>old</b> word')
  await wait(1000)
  type(complain, '<b>old</b>')
  await wait(5000)
  expect(save.mock.calls.map(([input]) => input.complain)).toEqual(['<b>old</b> word', '<b>old</b>'])
})

test.each([
  ['only spaces', ['  &nbsp; ']],
  ['only formatting', ['<b><br></b><ul><li></li></ul>']],
  ['text deleted before the first save', ['typed', '']],
])('a new visit with %s is never stored', async (_, texts) => {
  const { view, adapter, complain } = await writing()
  const save = vi.spyOn(adapter, 'saveVisit')
  for (const text of texts) type(complain, text)
  await wait(5000)
  expect(save).not.toHaveBeenCalled()
  expect(statusOf(view)).toBe('')
})

test('all text removed from a stored visit is saved as three empty boxes', async () => {
  const { adapter, complain, treatment } = await editing({ treatment: 'rest' })
  const save = vi.spyOn(adapter, 'saveVisit')
  type(complain, '<br>')
  type(treatment, '<div><br></div>')
  await wait(1000)
  expect(save.mock.calls.map(([input]) => input)).toEqual([expect.objectContaining({ complain: '', treatment: '', footnote: '' })])
})

test('the status goes from nothing to "Saving…" to "Saved", and is not announced', async () => {
  const { view, complain } = await writing()
  expect(statusOf(view)).toBe('')
  type(complain, 'a')
  await nextTick()
  expect(statusOf(view)).toBe('Saving…')
  await wait(1000)
  expect(statusOf(view)).toBe('Saved')
  expect(view.get('.status').element.closest('[aria-live], [role="status"], [role="alert"]')).toBeNull()
})

test('a failed save says so under the tool row, keeps the text, and the next change or "Try again" retries', async () => {
  const { view, adapter, button, complain, treatment } = await writing()
  const save = failing(adapter)
  treatment.focus()
  type(treatment, 'keep me')
  await wait(1000)
  expect(statusOf(view)).toBe('Not saved')
  expect(alertsOf(view)).toEqual(['The visit was not saved. Your text is still on screen. Try again.'])
  expect(view.get('.tools [role="alert"]').element).toBeTruthy()
  expect(treatment.innerHTML).toBe('keep me')
  expect(treatment.getAttribute('contenteditable')).toBe('true')

  type(complain, 'more')
  await wait(1000)
  expect(save).toHaveBeenCalledTimes(2)

  // Focus moving to the button is not itself a retry, which would take the button away.
  complain.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: button('Try again').element }))
  await wait()
  expect(save).toHaveBeenCalledTimes(2)

  save.mockRestore()
  treatment.focus()
  button('Try again').element.focus()
  await button('Try again').trigger('click')
  await wait()
  expect(document.activeElement).toBe(treatment)
  expect(statusOf(view)).toBe('Saved')
  expect(alertsOf(view)).toEqual([])
  expect((await adapter.listVisits('a'))[0]).toMatchObject({ complain: 'more', treatment: 'keep me' })
})

test('Done keeps the card open while the save fails', async () => {
  const { view, adapter, button, complain } = await writing()
  failing(adapter)
  type(complain, 'keep me')
  await button('Done').trigger('click')
  await wait()
  expect(view.findAll('[role="textbox"]')).toHaveLength(3)
  expect(statusOf(view)).toBe('Not saved')
})

test('a box over 100,000 characters stops the whole visit from being saved, and names the box', async () => {
  const { view, adapter, complain, footnote } = await writing()
  const save = vi.spyOn(adapter, 'saveVisit')
  type(complain, 'a'.repeat(100_000))
  await wait(1000)
  expect(save).toHaveBeenCalledTimes(1)

  const long = 'a'.repeat(100_001)
  type(complain, long)
  type(footnote, long)
  await wait(1000)
  expect(save).toHaveBeenCalledTimes(1)
  expect(statusOf(view)).toBe('Not saved')
  expect(alertsOf(view)).toEqual(['Complain is too long to save. Shorten it to save this visit.'])
  expect(view.findAll('button').map((b) => b.text())).not.toContain('Try again')
  expect(complain.innerHTML).toBe(long)

  type(complain, 'short')
  await wait(1000)
  expect(save).toHaveBeenCalledTimes(1)
  expect(alertsOf(view)).toEqual(['Footnote is too long to save. Shorten it to save this visit.'])

  type(footnote, 'short too')
  await wait(1000)
  expect(save).toHaveBeenCalledTimes(2)
  expect(statusOf(view)).toBe('Saved')
  expect(alertsOf(view)).toEqual([])
})

test('a save still queued when the card is removed writes the typed text', async () => {
  const { view, adapter, complain } = await writing()
  const calls = held(adapter)
  type(complain, 'a')
  await wait(1000)
  type(complain, 'ab')
  await wait(1000)
  view.unmount()
  await calls[0].ok()
  expect(calls.map((c) => c.input.complain)).toEqual(['a', 'ab'])
})

// Leaving the page and closing the window.
const dialogOf = (view: VueWrapper) => view.find('[role="dialog"]')

// The buttons of the leave dialog, after checking that it is the only one and what it says.
function question(view: VueWrapper, second: string) {
  expect(view.findAll('[role="dialog"]')).toHaveLength(1)
  const dialog = dialogOf(view)
  expect(dialog.get('h2').text()).toBe('This visit is not saved')
  expect(dialog.get('p').text()).toBe('If you leave now, the text typed since the last save will be lost.')
  const buttons = dialog.findAll('button')
  expect(buttons.map((b) => b.text())).toEqual(['Stay on this page', second])
  expect(document.activeElement).toBe(buttons[0].element)
  return buttons
}

test.each([
  ['Back to patients', 'home'],
  ['Edit patient', 'patient-edit'],
])('"%s" right after a keystroke saves first and asks nothing', async (label, route) => {
  const { view, router, adapter, button, complain } = await writing()
  type(complain, 'just typed')
  await button(label).trigger('click')
  await wait()
  expect(router.currentRoute.value.name).toBe(route)
  expect(dialogOf(view).exists()).toBe(false)
  expect((await adapter.listVisits('a'))[0].complain).toBe('just typed')
  await router.push({ name: 'patient', params: { id: 'a' } })
  await wait()
  expect(view.findAll('[role="textbox"]')).toHaveLength(0)
  expect(view.get('article').text()).toContain('just typed')
})

test.each([
  ['a failing save', 'text'],
  ['a box over the limit', 'a'.repeat(100_001)],
])('with %s, leaving asks first, and Stay or Escape keep the page and the text', async (_, text) => {
  const { view, router, adapter, button, treatment } = await writing()
  failing(adapter)
  for (const stay of ['button', 'Escape']) {
    treatment.focus()
    type(treatment, text)
    button('Back to patients').element.focus()
    await button('Back to patients').trigger('click')
    await wait()
    const [first] = question(view, 'Leave without saving')
    if (stay === 'button') await first.trigger('click')
    else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await wait()
    expect(dialogOf(view).exists()).toBe(false)
    expect(router.currentRoute.value.name).toBe('patient')
    expect(treatment.innerHTML).toBe(text)
    expect(document.activeElement).toBe(treatment)
  }
})

test('"Leave without saving" leaves, and nothing is written afterwards', async () => {
  const { view, router, adapter, button, complain } = await writing()
  const save = failing(adapter)
  type(complain, 'given up')
  await button('Back to patients').trigger('click')
  await wait()
  const [, leave] = question(view, 'Leave without saving')
  save.mockRestore()
  const after = vi.spyOn(adapter, 'saveVisit')
  await leave.trigger('click')
  await wait(5000)
  window.dispatchEvent(new Event('blur'))
  await wait()
  expect(router.currentRoute.value.name).toBe('home')
  expect(after).not.toHaveBeenCalled()
})

test('a locked app leaves the page at once', async () => {
  const { view, router, adapter, complain } = await writing()
  failing(adapter)
  type(complain, 'text')
  setSession({ kind: 'locked', clinicId: 'vasna' })
  await router.push({ name: 'home' })
  expect(router.currentRoute.value.name).toBe('home')
  expect(dialogOf(view).exists()).toBe(false)
})

test('a close request while writing resolves true once the text is saved', async () => {
  const { view, adapter, complain } = await writing()
  const calls = held(adapter)
  type(complain, 'just typed')
  let answer: boolean | undefined
  mayClose().then((value) => (answer = value))
  await wait()
  expect(answer).toBeUndefined()
  await calls[0].ok()
  expect(answer).toBe(true)
  expect(dialogOf(view).exists()).toBe(false)
})

test('a close request with a failing save asks once, and a second request gets the same answer', async () => {
  const { view, adapter, complain } = await writing()
  failing(adapter)
  complain.focus()
  type(complain, 'text')
  const answers: boolean[] = []
  const request = () => mayClose().then((value) => answers.push(value))
  request()
  request()
  await wait()
  request()
  await wait()
  const [stay] = question(view, 'Close without saving')
  expect(answers).toEqual([])
  await stay.trigger('click')
  await wait()
  expect(answers).toEqual([false, false, false])
  expect(document.activeElement).toBe(complain)

  request()
  await wait()
  const [, close] = question(view, 'Close without saving')
  await close.trigger('click')
  await wait()
  expect(answers.at(-1)).toBe(true)
})

test('after closing without saving, a window that stays open still saves the note on Done', async () => {
  const { view, adapter, button, complain } = await writing()
  failing(adapter)
  complain.focus()
  type(complain, 'text')
  await wait(1100)
  const answers: boolean[] = []
  mayClose().then((value) => answers.push(value))
  await wait()
  const [, close] = question(view, 'Close without saving')
  await close.trigger('click')
  await wait()
  expect(answers).toEqual([true])

  vi.mocked(adapter.saveVisit).mockRestore()
  const save = vi.spyOn(adapter, 'saveVisit')
  await button('Done').trigger('click')
  await wait()
  expect(save.mock.calls.map(([input]) => input.complain)).toEqual(['text'])
})

test('a close request resolves true once no card is being written', async () => {
  const { adapter, button, router, complain } = await writing()
  type(complain, 'text')
  await button('Done').trigger('click')
  await wait()
  failing(adapter)
  expect(await mayClose()).toBe(true)

  await button('New visit').trigger('click')
  await wait()
  // The visit of today is asked about first.
  await button('Add second visit').trigger('click')
  await wait()
  await router.push({ name: 'home' })
  expect(await mayClose()).toBe(true)
})

// The visit date.
const BAD_DATE = 'Choose a date that is not after today.'
const dateOf = (view: VueWrapper) => view.get<HTMLInputElement>('input[type="date"]')

// The value is applied when the field is left.
async function choose(view: VueWrapper, value: string) {
  await dateOf(view).setValue(value)
  await dateOf(view).trigger('blur')
}

test('a new visit holds today in India, from 1900 to today, with the unit beside it', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime('2026-12-30T23:00:00.000Z')
  const { view } = await open()
  const field = dateOf(view)
  expect(field.element.value).toBe('2026-12-31')
  expect(field.attributes()).toMatchObject({ min: '1900-01-01', max: '2026-12-31' })
  expect(view.get(`label[for="${field.attributes('id')}"]`).text()).toBe('Visit date')
  expect(field.element.parentElement!.textContent).toBe('Vasna')
})

test("an edit holds the visit's India date", async () => {
  const { view } = await editing({ visitDate: '2026-01-02T19:00:00.000Z' })
  expect(dateOf(view).element.value).toBe('2026-01-03')
})

test.each(['the field is left', 'Done is pressed'])('a changed date alone is saved only when %s', async (when) => {
  const { view, adapter, button } = await editing()
  const save = vi.spyOn(adapter, 'saveVisit')
  await dateOf(view).setValue('2025-12-31')
  await wait(5000)
  expect(save).not.toHaveBeenCalled()
  if (when === 'Done is pressed') await button('Done').trigger('click')
  else await dateOf(view).trigger('blur')
  await wait()
  expect(save.mock.calls.map(([input]) => input)).toEqual([expect.objectContaining({ date: '2025-12-31', complain: 'old' })])
})

test.each([
  ['empty', () => ''],
  ['tomorrow', () => istToday(new Date(Date.now() + 86_400_000))],
  ['before 1900', () => '1899-12-31'],
  ['a six-digit year', () => '200000-01-01'],
])('a date that is %s keeps the previous one and says so under the field', async (_, bad) => {
  const { view, adapter, complain } = await editing()
  const save = vi.spyOn(adapter, 'saveVisit')
  await choose(view, '2025-12-31')
  await wait()
  await choose(view, bad())
  const alert = view.get('.date [role="alert"]')
  expect(alert.text()).toBe(BAD_DATE)
  expect(dateOf(view).attributes('aria-describedby')).toBe(alert.attributes('id'))
  expect(dateOf(view).attributes('aria-invalid')).toBe('true')
  type(complain, 'more')
  await wait(1000)
  expect(save.mock.calls.map(([input]) => input.date)).toEqual(['2025-12-31', '2025-12-31'])

  await choose(view, '2025-12-30')
  await wait()
  expect(alertsOf(view)).toEqual([])
  expect(save.mock.calls.at(-1)![0].date).toBe('2025-12-30')
})

test('Done with a bad date saves the text, keeps the card open and focuses the field', async () => {
  const { view, adapter, button, complain } = await editing()
  type(complain, 'new text')
  await dateOf(view).setValue('')
  await button('Done').trigger('click')
  await wait()
  expect(view.findAll('[role="textbox"]')).toHaveLength(3)
  expect(document.activeElement).toBe(dateOf(view).element)
  expect(alertsOf(view)).toEqual([BAD_DATE])
  expect((await adapter.listVisits('a'))[0]).toMatchObject({ complain: 'new text', visitDate: '2026-01-02T05:00:00.000Z' })
})

test('leaving the page and closing the window do not wait for a good date', async () => {
  const { view, router, adapter, button, complain } = await editing()
  type(complain, 'new text')
  await dateOf(view).setValue('')
  expect(await mayClose()).toBe(true)
  await button('Back to patients').trigger('click')
  await wait()
  expect(router.currentRoute.value.name).toBe('home')
  expect((await adapter.listVisits('a'))[0]).toMatchObject({ complain: 'new text', visitDate: '2026-01-02T05:00:00.000Z' })
})

test('a new visit with only its date changed is never stored, and with text is stored under that date', async () => {
  const { view, adapter, complain } = await writing()
  const save = vi.spyOn(adapter, 'saveVisit')
  await choose(view, '2025-12-31')
  await wait(5000)
  expect(save).not.toHaveBeenCalled()
  expect(statusOf(view)).toBe('')
  type(complain, 'text')
  await wait(1000)
  expect(save.mock.calls.map(([input]) => input.date)).toEqual(['2025-12-31'])
})

test('after midnight in India the new day is accepted without opening the card again', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime('2026-12-30T18:00:00.000Z')
  const { view, adapter, complain } = await open()
  const save = vi.spyOn(adapter, 'saveVisit')
  vi.setSystemTime('2026-12-30T19:00:00.000Z')
  await dateOf(view).trigger('focus')
  expect(dateOf(view).attributes('max')).toBe('2026-12-31')
  type(complain, 'text')
  await choose(view, '2026-12-31')
  await flushPromises()
  expect(alertsOf(view)).toEqual([])
  expect(save.mock.calls.at(-1)![0].date).toBe('2026-12-31')
})

// The footnote banner and Repeat last treatment.
const past = (id: string, visitDate: string, fields: Partial<Visit> = {}) => ({
  id,
  patientId: 'a',
  clinicId: 'vasna' as const,
  visitDate,
  complain: '',
  treatment: '',
  footnote: '',
  ...fields,
})
const DEC_2 = 'Tuesday, 2 December 2025'
const DEC_1 = 'Monday, 1 December 2025'
const returning = (...visits: ReturnType<typeof past>[]) => open(new MemoryAdapter({ patients: [patient], visits }))
const both = (fields: Partial<Visit>, older: Partial<Visit>) =>
  returning(past('b', '2025-12-02T05:00:00.000Z', fields), past('a', '2025-12-01T05:00:00.000Z', older))

const bannerOf = (view: VueWrapper) => view.find('.reminder')
const banner = (view: VueWrapper) => [
  bannerOf(view).get('.label').text(),
  bannerOf(view).get('.rich-text').element.innerHTML,
]
const repeatOf = (view: VueWrapper) => view.findAll('button').find((b) => b.attributes('aria-label') === 'Repeat last treatment')
const fromOf = (view: VueWrapper) => view.get('.repeat span').text()

// jsdom has no editor: this inserts at the selection and reports it, as the browser does.
function inserting() {
  return vi.spyOn(document, 'execCommand').mockImplementation((_, __, value) => {
    const range = getSelection()!.getRangeAt(0)
    range.deleteContents()
    range.insertNode(range.createContextualFragment(value!))
    document.activeElement!.dispatchEvent(new Event('input'))
    return true
  })
}

test('a returning patient gets the last footnote above the date and the last treatment by the Treatment label', async () => {
  const { view, treatment } = await both({ footnote: '<ul><li><b>Allergy</b></li></ul>', treatment: 'rest' }, {})
  expect(banner(view)).toEqual([`Footnote from ${DEC_2}`, '<ul><li><b>Allergy</b></li></ul>'])
  expect(view.get('article').element.firstElementChild).toBe(bannerOf(view).element)
  expect(treatment.previousElementSibling!.contains(repeatOf(view)!.element)).toBe(true)
  expect(fromOf(view)).toBe(`From ${DEC_2}`)
})

test('Repeat is an icon button, named by its tooltip and label', async () => {
  const { view } = await both({ treatment: 'dose' }, {})
  const repeat = repeatOf(view)!
  expect(repeat.text()).toBe('')
  expect(repeat.attributes('title')).toBe('Repeat last treatment')
  expect(repeat.get('svg').attributes('aria-hidden')).toBe('true')
})

test('footnote and treatment are picked apart, from either unit, and formatting without text is empty', async () => {
  const { view } = await both(
    { clinicId: 'vadodara', treatment: 'new dose', footnote: '<b><br></b>' },
    { treatment: 'old dose', footnote: 'old warning' },
  )
  expect(banner(view)).toEqual([`Footnote from ${DEC_1}`, 'old warning'])
  expect(fromOf(view)).toBe(`From ${DEC_2}`)
})

test('an earlier visit on the same day counts, and the open visit never does', async () => {
  const today = past('t', new Date().toISOString(), { footnote: 'from this morning' })
  const { view, button } = await returning(today)
  await button('Add second visit').trigger('click')
  await flushPromises()
  expect(banner(view)[1]).toBe('from this morning')
  const [, , footnote] = view.findAll('[role="textbox"]')
  type(footnote.element as HTMLElement, 'written now')
  await flushPromises()
  expect(banner(view)[1]).toBe('from this morning')
  expect(repeatOf(view)).toBeUndefined()
})

test('moving the date back picks older notes, or takes banner and button away', async () => {
  const { view } = await both({ footnote: 'later', treatment: 'later dose' }, { footnote: 'earlier' })
  await choose(view, '2025-12-01')
  await flushPromises()
  expect(banner(view)).toEqual([`Footnote from ${DEC_1}`, 'earlier'])
  expect(repeatOf(view)).toBeUndefined()
  await choose(view, '2025-11-30')
  await flushPromises()
  expect(bannerOf(view).exists()).toBe(false)
})

test('a first visit has neither banner nor Repeat', async () => {
  const { view } = await open()
  expect(bannerOf(view).exists()).toBe(false)
  expect(view.find('.repeat').exists()).toBe(false)
})

test('an edit has neither banner nor Repeat, also through "Edit today\'s visit"', async () => {
  const older = past('a', '2025-12-01T05:00:00.000Z', { footnote: 'warning', treatment: 'dose' })
  const { view, button } = await returning(older, past('t', new Date().toISOString()))
  await button("Edit today's visit").trigger('click')
  await flushPromises()
  expect(view.findAll('[role="textbox"]')).toHaveLength(3)
  expect(bannerOf(view).exists()).toBe(false)
  expect(repeatOf(view)).toBeUndefined()
})

test('every press of Repeat adds the old treatment below the text, also after it was changed', async () => {
  const { view, adapter, treatment } = await both({ treatment: '<b>dose</b>' }, {})
  const save = vi.spyOn(adapter, 'saveVisit')
  const run = inserting()
  await repeatOf(view)!.trigger('click')
  expect(document.activeElement).toBe(treatment)
  type(treatment, 'changed')
  await repeatOf(view)!.trigger('click')
  await repeatOf(view)!.trigger('click')
  expect(run.mock.calls.map(([command, , value]) => [command, value])).toEqual(Array(3).fill(['insertHTML', '<b>dose</b>']))
  expect(treatment.textContent).toBe('changeddosedose')
  expect(repeatOf(view)!.attributes('disabled')).toBeUndefined()
  await view.findAll('button').find((b) => b.text() === 'Done')!.trigger('click')
  await flushPromises()
  expect(save.mock.calls.at(-1)![0].treatment).toBe('changed<div><b>dose</b><br></div><div><b>dose</b><br></div>')
})

test('a double click on Repeat adds the old treatment once', async () => {
  const { view } = await both({ treatment: 'dose' }, {})
  const run = inserting()
  for (const detail of [1, 2]) repeatOf(view)!.element.dispatchEvent(new MouseEvent('click', { detail, bubbles: true }))
  expect(run).toHaveBeenCalledTimes(1)
})

test('a Repeat past the limit adds nothing, says so under Treatment and can be pressed again', async () => {
  const { view, treatment } = await both({ treatment: 'a'.repeat(40_001) }, {})
  const run = inserting()
  treatment.innerHTML = 'b'.repeat(60_000)
  await repeatOf(view)!.trigger('click')
  expect(run).not.toHaveBeenCalled()
  expect(treatment.nextElementSibling!.textContent).toBe(TOO_LONG)
  treatment.innerHTML = 'shorter'
  await repeatOf(view)!.trigger('click')
  expect(run).toHaveBeenCalledTimes(1)
})

test('hostile markup in an old note comes through neither the banner nor Repeat', async () => {
  const hostile = '<b onclick="x()">Bold</b><img src="x" onerror="x()"><script>x()</script>'
  const { view } = await both({ footnote: hostile, treatment: hostile }, {})
  const run = inserting()
  expect(banner(view)[1]).toBe('<b>Bold</b>')
  await repeatOf(view)!.trigger('click')
  expect(run.mock.calls[0][2]).toBe('<b>Bold</b>')
})

test('undoing Repeat press by press removes each empty line', async () => {
  const { view, treatment } = await both({ treatment: 'dose' }, {})
  const run = inserting()
  treatment.innerHTML = 'mine'
  await repeatOf(view)!.trigger('click')
  const once = treatment.innerHTML
  await repeatOf(view)!.trigger('click')
  // What Ctrl+Z leaves in the real window.
  for (const before of [once, 'mine']) {
    treatment.innerHTML = `${before}<div><br></div>`
    treatment.dispatchEvent(new InputEvent('input', { inputType: 'historyUndo', bubbles: true }))
    await nextTick()
    expect(treatment.innerHTML).toBe(before)
  }
  await repeatOf(view)!.trigger('click')
  expect(run).toHaveBeenCalledTimes(3)
})

test('a visit dated after today closes with Done when its date is left alone', async () => {
  const { view, button } = await returning(past('f', '2999-05-05T05:00:00.000Z', { complain: 'cough' }))
  await button('Edit').trigger('click')
  await flushPromises()
  await button('Done').trigger('click')
  await flushPromises()
  expect(view.findAll('[role="textbox"]')).toHaveLength(0)
})

// Ctrl+S (D-13). shortcuts.test.ts has the key itself.
const spokenOf = (view: VueWrapper) => view.get('p.visually-hidden[role="status"]').text()
async function ctrlS(ms = 100) {
  runShortcut('save')
  await wait(ms)
}

test('Ctrl+S stores typed text at once, says Saved, and leaves the card, focus and caret', async () => {
  const { view, adapter, complain } = await writing()
  const save = vi.spyOn(adapter, 'saveVisit')
  complain.focus()
  type(complain, 'mild cough')
  getSelection()!.collapse(complain.firstChild, 4)
  await ctrlS(0)
  expect(save.mock.calls.map(([input]) => input.complain)).toEqual(['mild cough'])
  expect(statusOf(view)).toBe('Saved')
  expect(document.activeElement).toBe(complain)
  expect([getSelection()!.anchorNode, getSelection()!.anchorOffset]).toEqual([complain.firstChild, 4])
  expect(view.findAll('[role="textbox"]')[0].element).toBe(complain)
  type(complain, 'mild cough, fever')
  await wait(1000)
  expect(save.mock.calls.at(-1)![0].complain).toBe('mild cough, fever')
})

test.each([
  ['a card opened with Edit and left alone', async () => editing()],
  [
    'nothing changed since the last save',
    async () => {
      const page = await writing()
      type(page.complain, 'a')
      await wait(1000)
      return page
    },
  ],
])('Ctrl+S on %s says Saved and writes nothing', async (_, prepare) => {
  const { view, adapter } = await prepare()
  const save = vi.spyOn(adapter, 'saveVisit')
  await ctrlS()
  expect(statusOf(view)).toBe('Saved')
  expect(spokenOf(view)).toBe('Saved')
  expect(save).not.toHaveBeenCalled()
})

test('every press of Ctrl+S is read out, also the second in a row, and automatic saves are not', async () => {
  const { view, complain } = await writing()
  type(complain, 'a')
  await wait(1000)
  expect(spokenOf(view)).toBe('')
  await ctrlS()
  expect(spokenOf(view)).toBe('Saved')
  await ctrlS(0)
  expect(spokenOf(view)).toBe('')
  await wait(100)
  expect(spokenOf(view)).toBe('Saved')
})

test('Ctrl+S stores a date typed but not left yet', async () => {
  const { view, adapter } = await editing()
  const save = vi.spyOn(adapter, 'saveVisit')
  await dateOf(view).setValue('2025-12-31')
  await ctrlS()
  expect(save.mock.calls.map(([input]) => input.date)).toEqual(['2025-12-31'])
  expect(statusOf(view)).toBe('Saved')
})

test('Ctrl+S on an untouched new visit stores and shows nothing', async () => {
  const { view, adapter } = await writing()
  const save = vi.spyOn(adapter, 'saveVisit')
  await ctrlS()
  expect(save).not.toHaveBeenCalled()
  expect(statusOf(view)).toBe('')
  expect(spokenOf(view)).toBe('')
})

test('Ctrl+S with a failing save shows the message and never Saved', async () => {
  const { view, adapter, complain } = await writing()
  failing(adapter)
  type(complain, 'keep me')
  await ctrlS()
  expect(statusOf(view)).toBe('Not saved')
  expect(alertsOf(view)).toEqual(['The visit was not saved. Your text is still on screen. Try again.'])
  expect(spokenOf(view)).toBe('')
})

test('Ctrl+S with a box over 100,000 characters names the box and never says Saved', async () => {
  const { view, adapter, complain } = await writing()
  const save = vi.spyOn(adapter, 'saveVisit')
  type(complain, 'a'.repeat(100_001))
  await ctrlS()
  expect(save).not.toHaveBeenCalled()
  expect(statusOf(view)).toBe('Not saved')
  expect(alertsOf(view)).toEqual(['Complain is too long to save. Shorten it to save this visit.'])
  expect(spokenOf(view)).toBe('')
})

test.each(['text typed', 'nothing typed'])('Ctrl+S with a bad date and %s does not say Saved', async (what) => {
  const { view, adapter, complain } = await editing()
  await ctrlS()
  const save = vi.spyOn(adapter, 'saveVisit')
  if (what === 'text typed') type(complain, 'new text')
  await dateOf(view).setValue('')
  await ctrlS()
  expect(alertsOf(view)).toEqual([BAD_DATE])
  expect(statusOf(view)).toBe('')
  expect(spokenOf(view)).toBe('')
  // The text beside the bad date is stored, under the last good date.
  expect(save.mock.calls.map(([input]) => [input.complain, input.date])).toEqual(
    what === 'text typed' ? [['new text', '2026-01-02']] : [],
  )
})

test('Ctrl+S during a running save says Saved only when the newest text is stored', async () => {
  const { view, adapter, complain } = await writing()
  const calls = held(adapter)
  type(complain, 'a')
  await wait(1000)
  type(complain, 'ab')
  await ctrlS()
  expect([statusOf(view), spokenOf(view)]).toEqual(['Saving…', ''])
  await calls[0].ok()
  expect([statusOf(view), spokenOf(view)]).toEqual(['Saving…', ''])
  await calls[1].ok()
  await wait(100)
  expect(calls.map((c) => c.input.complain)).toEqual(['a', 'ab'])
  expect([statusOf(view), spokenOf(view)]).toEqual(['Saved', 'Saved'])
})

const LINE = 'Moved to Trash at the other unit. What you type is still saved, and restoring brings it back.'
const lineOf = (view: VueWrapper) => view.findAll('.tools [role="status"]').map((s) => s.text())

/** Records from the other unit were stored: the header reads a higher revision. */
async function arrive(adapter: MemoryAdapter) {
  adapter.syncStatus = { ...adapter.syncStatus, revision: adapter.syncStatus.revision + 1 }
  setStatus(adapter.syncStatus)
  await wait()
}

const complains = (adapter: MemoryAdapter) => adapter.saved.visits.map((v) => v.complain)

test.each(['Edit', 'New visit'])(
  'the card opened by %s says the case file is in Trash, and goes on saving',
  async (start) => {
    const { view, adapter, complain } = start === 'Edit' ? await editing() : await writing()
    complain.focus()
    type(complain, 'abc')
    getSelection()!.collapse(complain.firstChild, 1)
    await adapter.deleteCaseFile('a')
    await arrive(adapter)
    expect(lineOf(view)).toEqual([LINE])
    expect(complain.textContent).toBe('abc')
    expect(document.activeElement).toBe(complain)
    expect(getSelection()!.anchorOffset).toBe(1)
    await wait(1000)
    expect([statusOf(view), complains(adapter)]).toEqual(['Saved', ['abc']])
    type(complain, 'abcd')
    runShortcut('save')
    await wait()
    expect(complains(adapter)).toEqual(['abcd'])

    await adapter.restore(adapter.saved.trash['patient:a'].groupId)
    await arrive(adapter)
    expect(lineOf(view)).toEqual([])
    expect(complain.textContent).toBe('abc'.concat('d'))
  },
)

test('Done closes the card of a case file in Trash, and the typed text stays on the page', async () => {
  const { view, adapter, button, complain } = await writing()
  await adapter.deleteCaseFile('a')
  await arrive(adapter)
  type(complain, 'last words')
  await button('Done').trigger('click')
  await wait()
  expect(view.findAll('[role="textbox"]')).toHaveLength(0)
  expect(view.get('article').text()).toContain('last words')
  expect(complains(adapter)).toEqual(['last words'])
})

test.each([
  ['Back to patients', 'home'],
  ['Open Trash', 'trash'],
])('%s leaves a case file in Trash after saving, and asks when the save fails', async (way, to) => {
  const failed = await writing()
  await failed.adapter.deleteCaseFile('a')
  await arrive(failed.adapter)
  failing(failed.adapter)
  type(failed.complain, 'keep me')
  await failed.button(way).trigger('click')
  await wait()
  expect(dialogOf(failed.view).text()).toContain('This visit is not saved')
  expect(failed.router.currentRoute.value.name).toBe('patient')

  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  setStatus(null)
  const { adapter, button, complain, router } = await writing()
  await adapter.deleteCaseFile('a')
  await arrive(adapter)
  type(complain, 'keep me')
  await button(way).trigger('click')
  await wait()
  expect(router.currentRoute.value.name).toBe(to)
  expect(complains(adapter)).toEqual(['keep me'])
})
