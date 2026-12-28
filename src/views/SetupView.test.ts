import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AdapterError, adapterKey, type AdapterErrorCode } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import { useSession } from '../session'
import SetupView from './SetupView.vue'

const { session, setSession } = useSession()
const mounted: { unmount(): void }[] = []

beforeEach(() => setSession({ kind: 'setup_required' }))
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function start(adapter = new MemoryAdapter()) {
  const view = mount(SetupView, {
    attachTo: document.body,
    global: { provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  return view
}

type View = ReturnType<typeof start>

const unitId = (view: View) => view.get<HTMLInputElement>('input:not([type="password"]):not([type="checkbox"])')
const password = (view: View) => view.get<HTMLInputElement>('input[type="password"]')
const button = (view: View, text: string) => view.findAll('button').find((b) => b.text() === text)!
const printSheet = () => document.querySelector('.print-sheet')

async function signIn(view: View, id = 'vasna', secret = 'preview-only') {
  await unitId(view).setValue(id)
  await password(view).setValue(secret)
  await view.get('form').trigger('submit')
  await flushPromises()
}

function deferred(adapter: MemoryAdapter) {
  let resolve!: (r: { clinicId: 'vasna'; recoveryCode: string }) => void
  let reject!: (e: unknown) => void
  let progress!: (rows: number) => void
  const spy = vi.spyOn(adapter, 'beginSetup').mockImplementation(
    (_id, _secret, onProgress) =>
      new Promise((res, rej) => {
        progress = onProgress
        resolve = res
        reject = rej
      }),
  )
  return { spy, resolve: (r: Parameters<typeof resolve>[0]) => resolve(r), reject: (e: unknown) => reject(e), progress: (n: number) => progress(n) }
}

test('the form asks only for the unit ID and password, with focus on the ID', () => {
  const view = start()
  expect(view.get('h1').text()).toBe('Set up this PC')
  expect(view.text()).toContain('Enter the ID and password for this clinic. You need internet for this step only.')
  expect(view.findAll('label').map((l) => l.text())).toEqual(['Unit ID', 'Password'])
  expect(view.find('a, select').exists()).toBe(false)
  expect(document.activeElement).toBe(unitId(view).element)
})

test('the sign-in step, and only it, says to use the login on one PC', async () => {
  const sentence = "Use this unit's login on one PC only. Two PCs with the same login can give two patients the same code."
  const view = start()
  expect(view.text()).toContain(sentence)
  await signIn(view)
  expect(view.get('h1').text()).toBe('Save your recovery code')
  expect(view.text()).not.toContain(sentence)
})

test('empty fields show their errors and the adapter is not called', async () => {
  const adapter = new MemoryAdapter()
  const begin = vi.spyOn(adapter, 'beginSetup')
  const view = start(adapter)
  await unitId(view).setValue('   ')
  await view.get('form').trigger('submit')
  expect(view.text()).toContain('Enter the unit ID.')
  expect(view.text()).toContain('Enter the password.')
  expect(begin).not.toHaveBeenCalled()
})

test('the unit ID is trimmed, and the form is disabled while checking', async () => {
  const adapter = new MemoryAdapter()
  const call = deferred(adapter)
  const view = start(adapter)
  await signIn(view, '  vasna  ')
  expect(call.spy).toHaveBeenCalledWith('vasna', 'preview-only', expect.any(Function))
  expect(unitId(view).element.disabled).toBe(true)
  expect(password(view).element.disabled).toBe(true)
  expect(button(view, 'Checking…').element.hasAttribute('disabled')).toBe(true)
  await view.get('form').trigger('submit')
  expect(call.spy).toHaveBeenCalledOnce()
})

test.each<[AdapterErrorCode, string]>([
  ['invalid_credentials', 'The unit ID or password is wrong. Check both and try again.'],
  ['server_unreachable', 'Cannot reach the server. Check the internet connection and try again.'],
  ['server_error', 'The server had a problem. Try again in a few minutes.'],
  ['locked_out', 'Too many wrong attempts. Wait 15 minutes, then try again.'],
])('a failed sign-in (%s) keeps the unit ID and focuses an empty password', async (code, message) => {
  const view = start(new MemoryAdapter({ errors: { beginSetup: new AdapterError(code) } }))
  await signIn(view)
  expect(view.get('[role="alert"]').text()).toBe(message)
  expect(unitId(view).element.value).toBe('vasna')
  expect(password(view).element.value).toBe('')
  expect(document.activeElement).toBe(password(view).element)
})

test('progress shows the row count, and a download failure returns to the form', async () => {
  const adapter = new MemoryAdapter()
  const call = deferred(adapter)
  const view = start(adapter)
  await signIn(view)
  call.progress(500)
  await flushPromises()
  expect(view.get('h1').text()).toBe('Downloading records')
  expect(view.text()).toContain('500 records received. Keep the app open.')
  expect(view.find('[role="progressbar"]').exists()).toBe(true)
  expect(view.find('button').exists()).toBe(false)
  call.reject(new AdapterError('download_failed'))
  await flushPromises()
  expect(view.get('[role="alert"]').text()).toBe(
    'The download stopped, so setup is not complete. Check the internet connection and set up again.',
  )
  expect(unitId(view).element.value).toBe('vasna')
  expect(document.activeElement).toBe(password(view).element)
})

test('the recovery code must be confirmed before Finish setup opens Home', async () => {
  const view = start()
  await signIn(view)
  expect(view.get('h1').text()).toBe('Save your recovery code')
  expect(view.text()).toContain(
    'This PC is set up for Vasna. If you forget the password, this code opens the app. Write it down or print it, and keep it away from this PC. It will not be shown again.',
  )
  expect(view.get('.code').text()).toMatch(/^([0-9A-Z]{4}-){3}[0-9A-Z]{4}$/)
  expect(view.text()).not.toMatch(/one-time|server address/i)
  const finish = button(view, 'Finish setup')
  expect(finish.element.hasAttribute('disabled')).toBe(true)
  expect(view.get('label').text()).toBe('I have written down or printed the code')
  await view.get('input[type="checkbox"]').setValue(true)
  expect(finish.element.hasAttribute('disabled')).toBe(false)
  await finish.trigger('click')
  await flushPromises()
  expect(session.value).toEqual({ kind: 'unlocked', clinicId: 'vasna', notice: null })
})

test('a failed finish keeps the code on screen', async () => {
  const view = start(new MemoryAdapter({ errors: { finishSetup: new AdapterError('internal') } }))
  await signIn(view)
  await view.get('input[type="checkbox"]').setValue(true)
  await button(view, 'Finish setup').trigger('click')
  await flushPromises()
  expect(view.get('[role="alert"]').text()).toBe('The app had a problem. Close it and open it again.')
  expect(view.get('.code').text()).toBe('ABCD-EFGH-JKMN-PQRS')
})

test('Print code prints once, with a print sheet that goes away with the screen', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-27T06:00:00Z'))
  const print = vi.spyOn(window, 'print').mockImplementation(() => {})
  const view = start()
  expect(printSheet()).toBeNull()
  await signIn(view)
  await button(view, 'Print code').trigger('click')
  expect(print).toHaveBeenCalledOnce()
  expect([...printSheet()!.children].map((c) => c.textContent)).toEqual([
    'icmed recovery code',
    'Vasna Unit',
    'Sunday, 27 December 2026',
    'ABCD-EFGH-JKMN-PQRS',
    'Keep this away from the clinic PC',
  ])
  // Outside the app root, so print.css can hide everything else.
  expect(printSheet()!.parentElement).toBe(document.body)
  expect(view.findAll('button').map((b) => b.text())).toEqual(['Print code', 'Finish setup'])
  view.unmount()
  mounted.length = 0
  expect(printSheet()).toBeNull()
})
