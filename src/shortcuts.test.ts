// The shortcut table of the UI-SPEC (screen 6), through App.vue.
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { AdapterError, adapterKey, type Patient, type Visit } from './adapters/DataAdapter'
import { MemoryAdapter, type MemoryOptions } from './adapters/memory'
import App from './App.vue'
import { createAppRouter } from './router'
import type { SessionState } from './types/session'

const mounted: { unmount(): void }[] = []

afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
})

const person = (id: string, patientCode: string, fullName: string): Patient => ({
  id,
  clinicId: 'vasna',
  patientCode,
  fullName,
  gender: 'female',
  age: null,
  ageRecordedOn: null,
  phone: null,
  address: null,
  openedDate: null,
  duplicateCode: false,
})
const note = (patientId: string, complain: string, visitDate = '2026-01-02T05:00:00.000Z') =>
  ({ id: `v-${patientId}`, patientId, clinicId: 'vasna', visitDate, complain, treatment: '', footnote: '' }) as
    Visit & { patientId: string }
const patients = [person('a', 'VAS-0012', 'Asha Patel'), person('b', 'VAS-0013', 'Bina Shah')]
const unlocked: SessionState = { kind: 'unlocked', clinicId: 'vasna', notice: null }

async function start(
  options: MemoryOptions = {},
  state: SessionState = unlocked,
  prepare: (adapter: MemoryAdapter) => void = () => {},
) {
  const adapter = new MemoryAdapter({ patients, visits: [note('a', 'cough')], ...options })
  vi.spyOn(adapter, 'getSession').mockResolvedValue(state)
  prepare(adapter)
  const router = createAppRouter()
  const app = mount(App, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(app)
  await flushPromises()

  const button = (label: string) => app.findAll('button').find((b) => b.text() === label)!
  const click = async (label: string) => {
    await button(label).trigger('click')
    await flushPromises()
  }
  const go = async (name: string, id?: string) => {
    await router.push({ name, params: id ? { id } : {} })
    await flushPromises()
  }
  const focused = () => document.activeElement as HTMLElement
  // To the focused element, as a real key goes.
  const press = async (code: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { code, ctrlKey: true, bubbles: true, cancelable: true, ...init })
    focused().dispatchEvent(event)
    await flushPromises()
    return event
  }
  const route = () => router.currentRoute.value.name
  const dialogs = () => app.findAll('[role="dialog"]').map((d) => d.get('h2').text())
  const boxes = () => app.findAll('[role="textbox"]').map((b) => b.element as HTMLElement)
  const write = async (text: string) => {
    const box = boxes()[0]
    box.focus()
    box.innerHTML = text
    box.dispatchEvent(new Event('input'))
    await flushPromises()
  }
  const input = (selector = 'form input') => app.get<HTMLInputElement>(selector).element
  return { app, adapter, router, button, click, go, focused, press, route, dialogs, boxes, write, input }
}

type Page = Awaited<ReturnType<typeof start>>

const KEYS = ['KeyK', 'KeyN', 'KeyS']

/** Presses the three keys, or some of them, and says that nothing on the screen changed. */
async function nothing(page: Page, keys = KEYS) {
  const before = () => [page.route(), page.app.html(), page.focused()]
  const was = before()
  for (const code of keys) expect((await page.press(code)).defaultPrevented).toBe(true)
  expect(before()).toEqual(was)
}

describe('the browser action never runs, and nothing happens off the unlocked screens', () => {
  test.each<[string, SessionState]>([
    ['Setup', { kind: 'setup_required' }],
    ['Login', { kind: 'locked', clinicId: 'vasna' }],
    ['the start-up error', { kind: 'startup_error', path: 'C:/ClinicData/clinic.db', code: 'E1' }],
  ])('%s', async (_, state) => {
    await nothing(await start({}, state))
  })

  test.each([
    ['home', undefined],
    ['patient-new', undefined],
    ['patient', 'a'],
    ['patient-edit', 'a'],
  ])('%s: prevented, also for a held key', async (name, id) => {
    const page = await start()
    await page.go(name, id)
    for (const code of KEYS) expect((await page.press(code, { repeat: true })).defaultPrevented).toBe(true)
    expect(page.route()).toBe(name)
    expect(page.dialogs()).toEqual([])
  })

  test.each<[string, string, KeyboardEventInit]>([
    ['Ctrl+B', 'KeyB', {}],
    ['Ctrl+Shift+N', 'KeyN', { shiftKey: true }],
    ['AltGr+N', 'KeyN', { altKey: true }],
    ['Windows+Ctrl+N', 'KeyN', { metaKey: true }],
    ['N alone', 'KeyN', { ctrlKey: false }],
    ['K alone', 'KeyK', { ctrlKey: false }],
  ])('%s is left alone', async (_, code, init) => {
    const page = await start()
    expect((await page.press(code, init)).defaultPrevented).toBe(false)
    expect(page.route()).toBe('home')
    expect(page.dialogs()).toEqual([])
  })

  test('the listener goes with the app', async () => {
    const page = await start()
    mounted.pop()!.unmount()
    expect((await page.press('KeyK')).defaultPrevented).toBe(false)
  })
})

describe('Ctrl+K', () => {
  test.each([
    ['home', undefined],
    ['patient-new', undefined],
    ['patient', 'a'],
    ['patient-edit', 'a'],
  ])('opens the pop-up on %s, with the field focused', async (name, id) => {
    const page = await start()
    await page.go(name, id)
    await page.press('KeyK')
    expect(page.dialogs()).toEqual(['Find a patient'])
    expect(page.focused()).toBe(page.input('[role="dialog"] input'))
    expect(page.route()).toBe(name)
  })

  test.each<[string, (adapter: MemoryAdapter) => void]>([
    ['is loading', (a) => vi.spyOn(a, 'getPatient').mockReturnValue(new Promise(() => {}))],
    ['has failed', (a) => vi.spyOn(a, 'getPatient').mockRejectedValue(new AdapterError('internal'))],
  ])('opens it while the case file %s', async (_, prepare) => {
    const page = await start({}, unlocked, prepare)
    await page.go('patient', 'a')
    await page.press('KeyK')
    expect(page.dialogs()).toEqual(['Find a patient'])
  })

  test('from a note box, Escape gives the caret back', async () => {
    const page = await start()
    await page.go('patient', 'a')
    await page.press('KeyN')
    await page.write('mild cough')
    const box = page.boxes()[0]
    getSelection()!.collapse(box.firstChild, 4)
    await page.press('KeyK')
    expect(page.dialogs()).toEqual(['Find a patient'])
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    await flushPromises()
    expect(page.focused()).toBe(box)
    expect([getSelection()!.anchorNode, getSelection()!.anchorOffset]).toEqual([box.firstChild, 4])
    expect(box.innerHTML).toBe('mild cough')
  })

  test.each(['the field', 'Close'])('with the pop-up open, from %s it selects the search text', async (from) => {
    const page = await start()
    await page.press('KeyK')
    const field = page.app.get<HTMLInputElement>('[role="dialog"] input')
    await field.setValue('asha')
    await flushPromises()
    field.element.setSelectionRange(4, 4)
    if (from === 'Close') page.button('Close').element.focus()
    await page.press('KeyK')
    expect(page.focused()).toBe(field.element)
    expect([field.element.selectionStart, field.element.selectionEnd]).toEqual([0, 4])
    expect(page.dialogs()).toEqual(['Find a patient'])
  })

  test('works by the place of the key, so also with a Gujarati layout', async () => {
    const page = await start()
    await page.press('KeyN', { key: 'ન' })
    expect(page.route()).toBe('patient-new')
  })
})

describe('Ctrl+N', () => {
  test('on Home opens New patient', async () => {
    const page = await start()
    await page.press('KeyN')
    expect(page.route()).toBe('patient-new')
  })

  test('on an unchanged Edit patient opens New patient', async () => {
    const page = await start()
    await page.go('patient-edit', 'a')
    await page.press('KeyN')
    expect(page.route()).toBe('patient-new')
    expect(page.dialogs()).toEqual([])
    expect(page.input().value).toBe('')
  })

  test('on a changed Edit patient asks before it discards', async () => {
    const page = await start()
    await page.go('patient-edit', 'a')
    await page.app.get('form input').setValue('Changed Name')
    await page.press('KeyN')
    expect(page.dialogs()).toEqual(['Discard what you typed?'])
    expect(page.route()).toBe('patient-edit')
    await page.click('Keep editing')
    expect(page.input().value).toBe('Changed Name')
    await page.press('KeyN')
    await page.click('Discard')
    expect(page.route()).toBe('patient-new')
  })

  test('on New patient does nothing; the typed text and focus stay', async () => {
    const page = await start()
    await page.go('patient-new')
    await page.app.get('form input').setValue('Typed Name')
    await nothing(page, ['KeyN'])
    expect(page.input().value).toBe('Typed Name')
  })

  test('on a case file makes a new card with Complain in focus, and a held key makes one', async () => {
    const page = await start()
    await page.go('patient', 'a')
    await page.press('KeyN')
    await page.press('KeyN', { repeat: true })
    expect(page.boxes()).toHaveLength(3)
    expect(page.focused()).toBe(page.boxes()[0])
  })

  test('with a visit today asks the question', async () => {
    const page = await start({ visits: [note('a', 'cough', new Date().toISOString())] })
    await page.go('patient', 'a')
    await page.press('KeyN')
    expect(page.dialogs()).toEqual(['There is already a visit today'])
  })

  test('with a card being written saves and closes it first', async () => {
    const page = await start({ visits: [] })
    const save = vi.spyOn(page.adapter, 'saveVisit')
    await page.go('patient', 'a')
    await page.press('KeyN')
    await page.write('first')
    await page.press('KeyN')
    // The visit just written is today's, so the question comes.
    expect(save.mock.calls.map(([v]) => v.complain)).toEqual(['first'])
    expect(page.dialogs()).toEqual(['There is already a visit today'])
    expect(page.boxes()).toHaveLength(0)
  })

  test('with a failing save keeps the card and its text', async () => {
    const page = await start({ errors: { saveVisit: new AdapterError('internal') } })
    await page.go('patient', 'a')
    await page.press('KeyN')
    await page.write('keep me')
    await page.press('KeyN')
    expect(page.boxes()).toHaveLength(3)
    expect(page.boxes()[0].innerHTML).toBe('keep me')
  })

  test('with an untouched new card focuses it', async () => {
    const page = await start()
    await page.go('patient', 'a')
    await page.press('KeyN')
    const box = page.boxes()[0]
    box.blur()
    await page.press('KeyN')
    expect(page.boxes()).toEqual([box, ...page.boxes().slice(1)])
    expect(page.focused()).toBe(box)
  })

  test.each<[string, (adapter: MemoryAdapter) => void]>([
    ['is loading', (a) => vi.spyOn(a, 'getPatient').mockReturnValue(new Promise(() => {}))],
    ['has failed', (a) => vi.spyOn(a, 'getPatient').mockRejectedValue(new AdapterError('internal'))],
    ['has visits loading', (a) => vi.spyOn(a, 'listVisits').mockReturnValue(new Promise(() => {}))],
    ['has visits that failed', (a) => vi.spyOn(a, 'listVisits').mockRejectedValue(new AdapterError('internal'))],
  ])('on a case file that %s does nothing', async (_, prepare) => {
    const errors = vi.spyOn(console, 'error')
    const warnings = vi.spyOn(console, 'warn')
    const page = await start({}, unlocked, prepare)
    await page.go('patient', 'a')
    await nothing(page, ['KeyN'])
    expect(errors).not.toHaveBeenCalled()
    expect(warnings).not.toHaveBeenCalled()
  })

  test('after patient A to patient B makes a card for B', async () => {
    const page = await start()
    const save = vi.spyOn(page.adapter, 'saveVisit')
    await page.go('patient', 'a')
    await page.go('patient', 'b')
    await page.press('KeyN')
    await page.write('rash')
    await page.click('Done')
    expect(save.mock.calls.map(([v]) => [v.patientId, v.complain])).toEqual([['b', 'rash']])
  })

  test('after leaving a case file does what the next screen does', async () => {
    const page = await start()
    await page.go('patient', 'a')
    await page.go('home')
    await page.press('KeyN')
    expect(page.route()).toBe('patient-new')
  })
})

describe('over a dialog the keys do nothing', () => {
  test('the pop-up: Ctrl+N and Ctrl+S', async () => {
    const page = await start()
    await page.go('patient', 'a')
    await page.press('KeyK')
    await nothing(page, ['KeyN', 'KeyS'])
  })

  test('the discard question', async () => {
    const page = await start()
    await page.go('patient-new')
    await page.app.get('form input').setValue('Typed Name')
    void page.router.push({ name: 'home' })
    await flushPromises()
    expect(page.dialogs()).toEqual(['Discard what you typed?'])
    await nothing(page)
  })

  test("the question about today's visit", async () => {
    const page = await start({ visits: [note('a', 'cough', new Date().toISOString())] })
    await page.go('patient', 'a')
    await page.press('KeyN')
    expect(page.dialogs()).toEqual(['There is already a visit today'])
    await nothing(page)
  })

  test('the unsaved-visit question', async () => {
    const page = await start({ errors: { saveVisit: new AdapterError('internal') } })
    await page.go('patient', 'a')
    await page.press('KeyN')
    await page.write('keep me')
    void page.router.push({ name: 'home' })
    await flushPromises()
    expect(page.dialogs()).toEqual(['This visit is not saved'])
    await nothing(page)
  })

  test('the password dialog', async () => {
    const page = await start({}, { ...unlocked, notice: 'recovery_session' })
    await page.click('Enter password')
    expect(page.dialogs()).toEqual(['Enter the password'])
    await nothing(page)
  })

  test('the close question', async () => {
    let close!: () => Promise<boolean>
    const page = await start({}, unlocked, (adapter) => {
      adapter.syncStatus = { ...adapter.syncStatus, state: 'offline', unsent: 2 }
      vi.spyOn(adapter, 'onCloseRequested').mockImplementation(async (handler) => {
        close = handler
        return () => {}
      })
      vi.spyOn(adapter, 'syncNow').mockReturnValue(new Promise(() => {}))
    })
    void close()
    await flushPromises()
    expect(page.dialogs()).toHaveLength(1)
    await nothing(page)
  })
})

describe('while a patient form shows "Saving…"', () => {
  async function saving() {
    let fail!: () => Promise<unknown>
    const page = await start({}, unlocked, (adapter) => {
      vi.spyOn(adapter, 'registerPatient').mockImplementation(
        () =>
          new Promise((_, reject) => {
            fail = () => (reject(new AdapterError('internal')), flushPromises())
          }),
      )
    })
    await page.go('patient-new')
    await page.app.get('form input').setValue('Typed Name')
    await page.app.get('input[type="radio"][value="female"]').setValue()
    await page.app.get('form').trigger('submit')
    await flushPromises()
    return { page, fail: () => fail() }
  }

  test('no key does anything and Search is disabled, and after a failed save they work again', async () => {
    const { page, fail } = await saving()
    expect(page.button('Saving…').exists()).toBe(true)
    expect(page.button('Search').attributes('disabled')).toBeDefined()
    await nothing(page)
    await fail()
    expect(page.button('Search').attributes('disabled')).toBeUndefined()
    await page.press('KeyK')
    expect(page.dialogs()).toEqual(['Find a patient'])
  })

  test('after a save that worked they work again', async () => {
    const page = await start()
    await page.go('patient-new')
    await page.app.get('form input').setValue('Typed Name')
    await page.app.get('input[type="radio"][value="female"]').setValue()
    await page.app.get('form').trigger('submit')
    await flushPromises()
    expect(page.route()).toBe('patient')
    expect(page.button('Search').attributes('disabled')).toBeUndefined()
    await page.press('KeyN')
    expect(page.boxes()).toHaveLength(3)
  })
})

test('the buttons name their shortcut', async () => {
  const page = await start()
  const named = (label: string) => {
    const { title, 'aria-keyshortcuts': keys } = page.button(label).attributes()
    return [title, keys]
  }
  expect(named('Search')).toEqual(['Search (Ctrl+K)', 'Control+K'])
  expect(named('New patient')).toEqual(['New patient (Ctrl+N)', 'Control+N'])
  await page.go('patient', 'a')
  expect(named('New visit')).toEqual(['New visit (Ctrl+N)', 'Control+N'])
})
