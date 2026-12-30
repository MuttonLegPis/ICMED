import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, test, vi } from 'vitest'
import { h, ref } from 'vue'
import { AdapterError, adapterKey, type CaseFileRow, type SearchResults } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import SearchDialog from './SearchDialog.vue'

const NO_RESULT = 'No patient found. Check the spelling or the number.'
const FAILED = 'Could not search. Try again.'

enableAutoUnmount(afterEach)
afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

const row = (id: string, fields: Partial<CaseFileRow> = {}): CaseFileRow => ({
  id,
  clinicId: 'vasna',
  patientCode: `VAS-000${id}`,
  fullName: `Patient ${id}`,
  gender: 'female',
  age: null,
  ageRecordedOn: null,
  phone: null,
  address: null,
  openedDate: null,
  duplicateCode: false,
  lastVisit: null,
  ...fields,
})
const found = (...ids: string[]): SearchResults => ({ patients: ids.map((id) => row(id)), more: 0 })

function open(adapter = new MemoryAdapter()) {
  const view = mount(SearchDialog, {
    props: { clinicId: 'vasna' },
    attachTo: document.body,
    global: { provide: { [adapterKey as symbol]: adapter } },
  })
  const field = view.get('input')
  return {
    view,
    field,
    async type(text: string) {
      await field.setValue(text)
      await flushPromises()
    },
    async key(key: string, init: KeyboardEventInit = {}) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      field.element.dispatchEvent(event)
      await flushPromises()
      return event
    },
    rows: () => view.findAll('li'),
    names: () => view.findAll('li p:first-child').map((p) => p.text()),
    highlighted: () => view.findAll('li.highlighted p:first-child').map((p) => p.text()),
    status: () => view.get('[role="status"]').text(),
    opened: () => (view.emitted('open') ?? []).map(([patient]) => (patient as CaseFileRow).id),
  }
}

/** A pop-up whose answers the test gives itself. */
function late() {
  const adapter = new MemoryAdapter()
  const calls: { text: string; answer(results: SearchResults): void; fail(): void }[] = []
  vi.spyOn(adapter, 'searchPatients').mockImplementation(
    (text) =>
      new Promise((resolve, reject) =>
        calls.push({ text, answer: resolve, fail: () => reject(new AdapterError('internal')) }),
      ),
  )
  const answer = async (at: number, results: SearchResults) => {
    calls[at]!.answer(results)
    await flushPromises()
  }
  const fail = async (at: number) => {
    calls[at]!.fail()
    await flushPromises()
  }
  return { ...open(adapter), calls, asked: () => calls.map((c) => c.text), answer, fail }
}

/** A pop-up that answers every text with these results. */
function answering(results: SearchResults) {
  const adapter = new MemoryAdapter()
  vi.spyOn(adapter, 'searchPatients').mockResolvedValue(results)
  return open(adapter)
}

test('Down and Up move the highlight and stop at the ends, and Enter opens that patient', async () => {
  const popup = answering(found('1', '2', '3'))
  const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView')
  await popup.type('pat')
  expect(popup.highlighted()).toEqual(['Patient 1'])
  expect((await popup.key('ArrowUp')).defaultPrevented).toBe(true)
  expect(popup.highlighted()).toEqual(['Patient 1'])
  expect((await popup.key('ArrowDown')).defaultPrevented).toBe(true)
  expect(popup.highlighted()).toEqual(['Patient 2'])
  // A row below the fold comes into view, so Enter never opens one that is out of sight.
  expect(scrolled.mock.contexts.at(-1)).toBe(popup.rows()[1]!.element)
  await popup.key('ArrowDown')
  await popup.key('ArrowDown')
  expect(popup.highlighted()).toEqual(['Patient 3'])
  await popup.key('ArrowUp')
  await popup.key('Enter')
  expect(popup.opened()).toEqual(['2'])
})

test('the first result is highlighted again when the results change', async () => {
  const popup = late()
  await popup.type('p')
  await popup.answer(0, found('1', '2'))
  await popup.key('ArrowDown')
  await popup.type('pa')
  await popup.answer(1, found('1', '2'))
  expect(popup.highlighted()).toEqual(['Patient 1'])
})

test('a click opens the clicked patient and leaves the focus in the field', async () => {
  const popup = answering(found('1', '2'))
  await popup.type('pat')
  const mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
  popup.rows()[1]!.element.dispatchEvent(mousedown)
  expect(mousedown.defaultPrevented).toBe(true)
  await popup.rows()[1]!.trigger('click')
  expect(popup.opened()).toEqual(['2'])
})

test.each(['Home', 'End', 'ArrowLeft', 'ArrowRight'])('%s keeps its effect in the field', async (key) => {
  const popup = answering(found('1', '2'))
  await popup.type('pat')
  expect((await popup.key(key)).defaultPrevented).toBe(false)
})

test.each(['Enter', 'ArrowDown', 'ArrowUp'])('%s is left to an input method that is composing', async (key) => {
  const popup = answering(found('1', '2', '3'))
  await popup.type('pat')
  await popup.key('ArrowDown')
  expect((await popup.key(key, { isComposing: true })).defaultPrevented).toBe(false)
  expect(popup.highlighted()).toEqual(['Patient 2'])
  expect(popup.opened()).toEqual([])
})

test('three quick changes ask twice, and only the answer to the last text shows', async () => {
  const popup = late()
  await popup.type('a')
  await popup.type('ab')
  await popup.type('abc')
  expect(popup.asked()).toEqual(['a'])
  await popup.answer(0, found('1'))
  expect(popup.asked()).toEqual(['a', 'abc'])
  expect(popup.rows()).toHaveLength(0)
  await popup.answer(1, found('2'))
  expect(popup.names()).toEqual(['Patient 2'])
})

test('Enter while the answer is pending opens the first result once when it arrives', async () => {
  const popup = late()
  await popup.type('a')
  await popup.key('Enter')
  await popup.key('Enter')
  expect(popup.opened()).toEqual([])
  await popup.answer(0, found('1', '2'))
  expect(popup.opened()).toEqual(['1'])
})

test('a waiting Enter is dropped when the text changes, until the next Enter', async () => {
  const popup = late()
  await popup.type('a')
  await popup.key('Enter')
  await popup.type('ab')
  await popup.answer(0, found('1'))
  await popup.answer(1, found('2'))
  expect(popup.opened()).toEqual([])
  await popup.key('Enter')
  expect(popup.opened()).toEqual(['2'])
})

test.each(['no result', 'a failure'])('a waiting Enter opens nothing after %s', async (answer) => {
  const popup = late()
  await popup.type('a')
  await popup.key('Enter')
  if (answer === 'a failure') await popup.fail(0)
  else await popup.answer(0, found())
  expect(popup.opened()).toEqual([])
  expect(popup.asked()).toEqual(['a'])
})

test('Enter never opens a result of the text before, which is still on screen', async () => {
  const popup = late()
  await popup.type('a')
  await popup.answer(0, found('1'))
  await popup.type('ab')
  expect(popup.names()).toEqual(['Patient 1'])
  await popup.key('Enter')
  expect(popup.opened()).toEqual([])
  await popup.answer(1, found('2'))
  expect(popup.opened()).toEqual(['2'])
})

test('Enter opens nothing of an older text after an answer in between was ignored', async () => {
  const popup = late()
  await popup.type('a')
  await popup.answer(0, found('1'))
  await popup.type('ab')
  await popup.type('abc')
  await popup.answer(1, found('2'))
  await popup.type('ab')
  await popup.key('Enter')
  expect(popup.opened()).toEqual([])
  await popup.answer(2, found('3'))
  await popup.answer(3, found('2'))
  expect(popup.opened()).toEqual(['2'])
})

test('clearing the field removes the results at once, and a later answer shows nothing', async () => {
  const popup = late()
  await popup.type('a')
  await popup.answer(0, found('1'))
  await popup.type('ab')
  await popup.type('')
  expect(popup.rows()).toHaveLength(0)
  expect(popup.status()).toBe('')
  await popup.answer(1, found('2'))
  expect(popup.rows()).toHaveLength(0)
  expect(popup.status()).toBe('')
  expect(popup.asked()).toEqual(['a', 'ab'])
})

test('a text typed again after clearing is asked again', async () => {
  const popup = late()
  await popup.type('a')
  await popup.answer(0, found('1'))
  await popup.type('ab')
  await popup.type('')
  await popup.type('a')
  await popup.answer(1, found('2'))
  await popup.answer(2, found('1'))
  expect(popup.names()).toEqual(['Patient 1'])
})

test('spaces alone show no result and no message, and ask nothing', async () => {
  const popup = late()
  await popup.type('   ')
  expect(popup.asked()).toEqual([])
  expect(popup.rows()).toHaveLength(0)
  expect(popup.view.text()).not.toContain(NO_RESULT)
  expect(popup.status()).toBe('')
})

test.each([
  [7, '1 more. Type more to narrow the list.'],
  [6, undefined],
])('%i matches show 6 rows', async (count, line) => {
  const patients = Array.from({ length: count }, (_, i) => row(String(i), { fullName: `Shah ${i}` }))
  const popup = open(new MemoryAdapter({ patients }))
  await popup.type('shah')
  expect(popup.rows()).toHaveLength(6)
  if (line) expect(popup.view.text()).toContain(line)
  else expect(popup.view.text()).not.toContain('more.')
  expect(popup.status()).toBe(`${count} patients found`)
})

test.each([
  [found('1'), '1 patient found'],
  [found('1', '2'), '2 patients found'],
  [found(), NO_RESULT],
])('the status announces the count', async (results, message) => {
  const popup = answering(results)
  expect(popup.status()).toBe('')
  await popup.type('pat')
  expect(popup.status()).toBe(message)
})

test('no match says so', async () => {
  const popup = answering(found())
  await popup.type('zz')
  expect(popup.view.get('p.muted').text()).toBe(NO_RESULT)
})

test('a failed search says so, repeats nothing by itself, and the next keystroke asks again', async () => {
  const popup = late()
  await popup.type('a')
  await popup.fail(0)
  expect(popup.view.get('[role="alert"]').text()).toBe(FAILED)
  expect(popup.field.element.value).toBe('a')
  expect(popup.asked()).toEqual(['a'])
  await popup.type('ab')
  expect(popup.asked()).toEqual(['a', 'ab'])
  // Back to the failed text before the answer: it was never found, so it is asked again.
  await popup.type('a')
  await popup.answer(1, found('2'))
  await popup.answer(2, found('1'))
  expect(popup.names()).toEqual(['Patient 1'])
  expect(popup.view.find('[role="alert"]').exists()).toBe(false)
})

test('the detail line leaves out a missing code, tags a shared one and shows markup as text', async () => {
  const popup = answering({
    patients: [
      row('1', { patientCode: null, lastVisit: '2026-12-27T05:00:00Z' }),
      row('2', { patientCode: 'VAS-0012' }),
      row('3', { duplicateCode: true }),
      row('4', { fullName: '<img src=x onerror=alert(1)>' }),
    ],
    more: 0,
  })
  await popup.type('pat')
  const lines = popup.rows().map((li) => li.findAll('p')[1]!.text())
  expect(lines.slice(0, 3)).toEqual([
    'Last visit 27 Dec 2026',
    'VAS-0012 · No visits',
    'VAS-0003 Duplicate code · No visits',
  ])
  expect(popup.names()[3]).toBe('<img src=x onerror=alert(1)>')
  expect(popup.view.find('img').exists()).toBe(false)
})

test('the field is a combobox that names the highlighted option of its listbox', async () => {
  const popup = answering(found('1', '2'))
  const attribute = (name: string) => popup.field.attributes(name)
  const list = () => popup.view.get(`[id="${attribute('aria-controls')}"]`)
  expect(attribute('role')).toBe('combobox')
  expect(attribute('aria-expanded')).toBe('false')
  expect(attribute('aria-activedescendant')).toBeUndefined()
  expect(list().attributes('role')).toBe('listbox')
  await popup.type('pat')
  expect(attribute('aria-expanded')).toBe('true')
  const options = list().findAll('[role="option"]')
  const selected = () => options.map((o) => o.attributes('aria-selected'))
  expect(options).toHaveLength(2)
  expect(selected()).toEqual(['true', 'false'])
  expect(attribute('aria-activedescendant')).toBe(options[0]!.attributes('id'))
  await popup.key('ArrowDown')
  expect(selected()).toEqual(['false', 'true'])
  expect(attribute('aria-activedescendant')).toBe(options[1]!.attributes('id'))
})

test('Tab goes from the field to Close and back', async () => {
  const popup = answering(found('1', '2'))
  await popup.type('pat')
  const close = popup.view.get('button').element
  // The only two stops: the dialog wraps Tab between them, and no result takes focus.
  expect(popup.view.findAll('input, button, a[href], [tabindex="0"]').map((e) => e.element)).toEqual([
    popup.field.element,
    close,
  ])
  close.focus()
  await popup.key('Tab')
  expect(document.activeElement).toBe(popup.field.element)
  await popup.key('Tab', { shiftKey: true })
  expect(document.activeElement).toBe(close)
})

test('an answer after the pop-up is gone does nothing', async () => {
  const popup = late()
  await popup.type('a')
  await popup.key('Enter')
  await popup.type('ab')
  await popup.key('Enter')
  popup.view.unmount()
  await popup.answer(0, found('1'))
  expect(popup.opened()).toEqual([])
  expect(popup.asked()).toEqual(['a'])
})

test('the pop-up opens at the top of the window', () => {
  expect(open().view.get('[role="dialog"]').classes()).toContain('top')
})

/** The pop-up under a parent that takes it away when it asks to close, as App does. */
async function over(html: string) {
  document.body.innerHTML = html
  const place = document.body.firstElementChild as HTMLElement
  const start = () => {
    const shown = ref(true)
    const provide = { [adapterKey as symbol]: new MemoryAdapter() }
    const view = mount(
      () => (shown.value ? h(SearchDialog, { clinicId: 'vasna', onClose: () => (shown.value = false) }) : null),
      { attachTo: document.body, global: { provide } },
    )
    return {
      async close(how: string) {
        // The browser moves the selection when the field takes focus; jsdom does not.
        getSelection()!.removeAllRanges()
        if (how === 'Close') await view.get('button').trigger('click')
        else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        await flushPromises()
        expect(document.querySelector('[role="dialog"]')).toBeNull()
      },
    }
  }
  return { place, start }
}

const selection = () => {
  const { anchorNode, anchorOffset, focusNode, focusOffset } = getSelection()!
  return { anchorNode, anchorOffset, focusNode, focusOffset }
}

test.each([
  ['Escape', 3, 3],
  ['Close', 3, 3],
  ['Escape', 1, 6],
  ['Close', 1, 6],
])('%s gives a note box its focus and the selection %i to %i back', async (how, from, to) => {
  const { place, start } = await over('<div contenteditable="true"><b>mild</b> fever</div>')
  const text = place.lastChild!
  place.focus()
  getSelection()!.setBaseAndExtent(text, from, text, to)
  const popup = start()
  expect(document.activeElement).toBe(document.querySelector('[role="dialog"] input'))
  await popup.close(how)
  expect(document.activeElement).toBe(place)
  expect(selection()).toEqual({ anchorNode: text, anchorOffset: from, focusNode: text, focusOffset: to })
})

test('an ordinary input gets the focus back, and its selection is left alone', async () => {
  const { place, start } = await over('<input value="Asha">')
  const input = place as HTMLInputElement
  input.focus()
  input.setSelectionRange(1, 3)
  const popup = start()
  const added = vi.spyOn(getSelection()!, 'addRange')
  await popup.close('Escape')
  expect(document.activeElement).toBe(input)
  expect([input.selectionStart, input.selectionEnd]).toEqual([1, 3])
  expect(added).not.toHaveBeenCalled()
})

test('a button gets the focus back', async () => {
  const { place, start } = await over('<button>Search</button>')
  place.focus()
  await start().close('Close')
  expect(document.activeElement).toBe(place)
})

test('a box removed while the pop-up was open gets nothing back', async () => {
  const { place, start } = await over('<div contenteditable="true">fever</div>')
  place.focus()
  getSelection()!.setBaseAndExtent(place.firstChild!, 2, place.firstChild!, 2)
  const popup = start()
  place.remove()
  await popup.close('Escape')
  expect(getSelection()!.rangeCount).toBe(0)
})
