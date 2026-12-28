import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AdapterError, adapterKey, type AdapterErrorCode } from '../adapters/DataAdapter'
import { MemoryAdapter, type MemoryOptions } from '../adapters/memory'
import { useSession } from '../session'
import LoginView from './LoginView.vue'

const { session, setSession } = useSession()
const mounted: { unmount(): void }[] = []
const locked = { kind: 'locked', clinicId: 'vasna' } as const

beforeEach(() => setSession(locked))
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
})

function start(options: MemoryOptions = {}) {
  const adapter = new MemoryAdapter({ setupComplete: true, ...options })
  const view = mount(LoginView, {
    attachTo: document.body,
    global: { provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  return { view, adapter }
}

type View = ReturnType<typeof start>['view']

const button = (view: View, text: string) => view.findAll('button').find((b) => b.text() === text)!
const field = (view: View) => view.get<HTMLInputElement>('input')

async function submit(view: View, value: string) {
  await field(view).setValue(value)
  await view.get('form').trigger('submit')
  await flushPromises()
}

test('shows the unit, one focused password field and no ID field', () => {
  const { view } = start()
  expect(view.get('h1').text()).toBe('Vasna Unit')
  expect(view.findAll('input')).toHaveLength(1)
  expect(view.get('label').text()).toBe('Password')
  expect(field(view).element.type).toBe('password')
  expect(document.activeElement).toBe(field(view).element)
  expect(view.findAll('button').map((b) => b.text())).toEqual([
    'Show',
    'Log in to Vasna',
    'Forgot password?',
    'Reset this PC',
  ])
})

test('the right password unlocks', async () => {
  const { view } = start()
  await submit(view, 'preview-only')
  expect(session.value).toEqual({ kind: 'unlocked', clinicId: 'vasna', notice: null })
})

test('an empty password is not sent', async () => {
  const { view, adapter } = start()
  const login = vi.spyOn(adapter, 'loginWithPassword')
  await submit(view, '')
  expect(view.text()).toContain('Enter the password.')
  expect(login).not.toHaveBeenCalled()
})

test('only one login runs at a time', async () => {
  const { view, adapter } = start()
  const login = vi.spyOn(adapter, 'loginWithPassword').mockReturnValue(new Promise(() => {}))
  await submit(view, 'preview-only')
  expect(button(view, 'Checking…').element.hasAttribute('disabled')).toBe(true)
  expect(field(view).element.disabled).toBe(true)
  expect(button(view, 'Forgot password?').element.hasAttribute('disabled')).toBe(true)
  expect(button(view, 'Reset this PC').element.hasAttribute('disabled')).toBe(true)
  await view.get('form').trigger('submit')
  expect(login).toHaveBeenCalledOnce()
})

test.each<[AdapterErrorCode, string]>([
  ['wrong_password', 'Wrong password. Try again.'],
  ['wrong_password_offline', 'Wrong password. If it was changed recently, connect to the internet and try again.'],
  [
    'password_changed_offline',
    'This password was changed. Connect to the internet and use the new password, or use the recovery code.',
  ],
  ['locked_out', 'Too many wrong attempts. Wait 15 minutes, then try again.'],
])('login error %s is shown under an empty, focused field', async (code, message) => {
  const { view } = start({ errors: { loginWithPassword: new AdapterError(code) } })
  await submit(view, 'nope')
  const input = field(view)
  expect(view.get(`[id="${input.attributes('aria-describedby')}"]`).text()).toBe(message)
  expect(input.attributes('aria-invalid')).toBe('true')
  expect(input.element.value).toBe('')
  expect(document.activeElement).toBe(input.element)
})

test('"Forgot password?" swaps to the recovery form and back', async () => {
  const { view } = start()
  await button(view, 'Forgot password?').trigger('click')
  expect(view.get('h1').text()).toBe('Enter recovery code')
  expect(view.text()).toContain('The code opens the app for this session only. Your password does not change.')
  expect(view.findAll('input')).toHaveLength(1)
  expect(view.get('label').text()).toBe('Recovery code')
  expect(field(view).element.type).toBe('text')
  expect(field(view).element.style.textTransform).toBe('uppercase')
  expect(document.activeElement).toBe(field(view).element)
  await button(view, 'Back to password').trigger('click')
  expect(view.get('h1').text()).toBe('Vasna Unit')
  expect(document.activeElement).toBe(field(view).element)
})

test('a wrong recovery code shows its message and stays for checking', async () => {
  const { view } = start()
  await button(view, 'Forgot password?').trigger('click')
  await submit(view, '0000-0000')
  expect(view.text()).toContain('That code is not correct. Check each character and try again.')
  expect(field(view).element.value).toBe('0000-0000')
  expect(document.activeElement).toBe(field(view).element)
})

test('the recovery code is sent as typed and unlocks with a notice', async () => {
  const { view, adapter } = start()
  const login = vi.spyOn(adapter, 'loginWithRecoveryCode')
  await button(view, 'Forgot password?').trigger('click')
  expect(button(view, 'Open with code')).toBeDefined()
  await submit(view, ' abcd efgh-jkmn pqrs ')
  expect(login).toHaveBeenCalledWith(' abcd efgh-jkmn pqrs ')
  expect(session.value).toEqual({ kind: 'unlocked', clinicId: 'vasna', notice: 'recovery_session' })
})
