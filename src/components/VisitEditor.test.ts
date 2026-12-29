import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { nextTick } from 'vue'
import { RouterView } from 'vue-router'
import { adapterKey, type Patient } from '../adapters/DataAdapter'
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

// Mounts the case file and opens a new visit, which is the writing card.
async function open(adapter = new MemoryAdapter({ patients: [patient] })) {
  const router = createAppRouter()
  await router.push({ name: 'patient', params: { id: 'a' } })
  const view = mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  await flushPromises()
  await view.findAll('button').find((b) => b.text() === 'New visit')!.trigger('click')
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

test('the toolbar is a labelled group, and tab order is the buttons, Done, then the boxes', async () => {
  const { view } = await open()
  const group = view.get('[role="group"]')
  expect(group.attributes('aria-label')).toBe('Formatting')
  expect(group.findAll('button')).toHaveLength(4)
  const order = view
    .get('article')
    .findAll('button, [contenteditable]')
    .map((el) => el.text() || view.get(`#${el.attributes('aria-labelledby')}`).text())
  expect(order).toEqual(['Bold', 'Italic', 'Underline', 'Bullet list', 'Done', 'Complain', 'Treatment', 'Footnote'])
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
