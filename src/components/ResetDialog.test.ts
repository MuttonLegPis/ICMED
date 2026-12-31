// Mounted through LoginView, which opens the dialog and drops its fields on close.
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AdapterError, adapterKey } from '../adapters/DataAdapter'
import { MemoryAdapter, type MemoryOptions } from '../adapters/memory'
import { useSession } from '../session'
import LoginView from '../views/LoginView.vue'

const { session, setSession } = useSession()
const mounted: { unmount(): void }[] = []
const locked = { kind: 'locked', clinicId: 'vasna' } as const

beforeEach(() => setSession(locked))
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
})

async function open(options: MemoryOptions = {}) {
  const adapter = new MemoryAdapter({ setupComplete: true, ...options })
  const view = mount(LoginView, {
    attachTo: document.body,
    global: { provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  const link = view.findAll('button').find((b) => b.text() === 'Reset this PC')!
  ;(link.element as HTMLElement).focus()
  await link.trigger('click')
  return { view, adapter, link }
}

type View = Awaited<ReturnType<typeof open>>['view']

const dialog = (view: View) => view.get('[role="dialog"]')
const inputs = (view: View) => dialog(view).findAll<HTMLInputElement>('input')
const button = (view: View, text: string) => dialog(view).findAll('button').find((b) => b.text() === text)!
const disabled = (view: View) => button(view, 'Reset this PC').element.hasAttribute('disabled')

async function fill(view: View, secret: string, confirmation = 'RESET') {
  await inputs(view)[0].setValue(secret)
  await inputs(view)[1].setValue(confirmation)
}

async function confirm(view: View) {
  await button(view, 'Reset this PC').trigger('click')
  await flushPromises()
}

test('explains the reset, focuses the first field and puts "Keep this PC" first', async () => {
  const { view } = await open()
  expect(dialog(view).get('h2').text()).toBe('Reset this PC?')
  expect(dialog(view).text()).toContain(
    'This PC will no longer be set up for Vasna and will return to first-time setup. The current records file is renamed and kept on this PC. Setting up again needs internet.',
  )
  expect(dialog(view).findAll('label').map((l) => l.text())).toEqual([
    'Password or recovery code',
    'Type RESET to confirm',
  ])
  expect(inputs(view)[0].element.type).toBe('password')
  expect(document.activeElement).toBe(inputs(view)[0].element)
  expect(dialog(view).findAll('button').map((b) => b.text())).toEqual(['Show', 'Keep this PC', 'Reset this PC'])
})

test('Reset needs a secret and exactly RESET, and Enter has nothing to submit', async () => {
  const { view, adapter } = await open()
  const reset = vi.spyOn(adapter, 'resetPc')
  expect(disabled(view)).toBe(true)
  await fill(view, '', 'RESET')
  expect(disabled(view)).toBe(true)
  await fill(view, 'preview-only', 'reset')
  expect(disabled(view)).toBe(true)
  await fill(view, 'preview-only', 'RESET ')
  expect(disabled(view)).toBe(true)
  await fill(view, 'preview-only')
  expect(disabled(view)).toBe(false)
  // Without a form, Enter in a field cannot press the button.
  expect(dialog(view).find('form').exists()).toBe(false)
  await inputs(view)[1].trigger('keydown', { key: 'Enter' })
  expect(reset).not.toHaveBeenCalled()
})

test.each([
  [new AdapterError('wrong_secret'), 'Wrong password or recovery code.'],
  [
    new AdapterError('pending_changes', 3),
    'Cannot reset. 3 changes on this PC have not been uploaded yet. Connect to the internet and log in with the password first. If the number does not go down, contact the developer.',
  ],
])('a refused reset (%s) shows why and clears the secret', async (error, message) => {
  const { view } = await open({ errors: { resetPc: error } })
  await fill(view, 'preview-only')
  await confirm(view)
  expect(dialog(view).get('[role="alert"]').text()).toBe(message)
  expect(inputs(view)[0].element.value).toBe('')
  expect(document.activeElement).toBe(inputs(view)[0].element)
  expect(session.value).toEqual(locked)
})

test('success leads to Setup', async () => {
  const { view, adapter } = await open()
  await fill(view, 'preview-only')
  await confirm(view)
  expect(session.value).toEqual({ kind: 'setup_required' })
  expect(adapter.saved.setupComplete).toBe(false)
})

test('the dialog cannot be closed or repeated while the reset runs', async () => {
  const { view, adapter } = await open()
  const reset = vi.spyOn(adapter, 'resetPc').mockReturnValue(new Promise(() => {}))
  await fill(view, 'preview-only')
  await confirm(view)
  expect(disabled(view)).toBe(true)
  expect(button(view, 'Keep this PC').element.hasAttribute('disabled')).toBe(true)
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  await flushPromises()
  expect(view.find('[role="dialog"]').exists()).toBe(true)
  expect(reset).toHaveBeenCalledOnce()
})

test.each(['Keep this PC', 'Escape'])('%s closes the dialog and clears both fields', async (how) => {
  const { view, link } = await open()
  await fill(view, 'preview-only')
  if (how === 'Escape') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  else await button(view, how).trigger('click')
  await flushPromises()
  expect(view.find('[role="dialog"]').exists()).toBe(false)
  expect(document.activeElement).toBe(link.element)
  await link.trigger('click')
  expect(inputs(view).map((i) => i.element.value)).toEqual(['', ''])
})
