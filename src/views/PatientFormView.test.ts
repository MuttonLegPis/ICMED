import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RouterView } from 'vue-router'
import { AdapterError, adapterKey } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import { createAppRouter } from '../router'
import { useSession } from '../session'

const { setSession } = useSession()
const mounted: { unmount(): void }[] = []

beforeEach(() => setSession({ kind: 'unlocked', clinicId: 'vasna', notice: null }))
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
})

// Through a router view, because a route leave guard only registers inside one.
async function start(adapter = new MemoryAdapter()) {
  const router = createAppRouter()
  const view = mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  await router.push('/patients/new')
  await flushPromises()
  return { view, router, adapter, register: vi.spyOn(adapter, 'registerPatient') }
}

// The app always reaches the form from Home, so history Back has somewhere to go.
async function fromHome(router: Awaited<ReturnType<typeof start>>['router']) {
  await router.push('/home')
  await router.push('/patients/new')
  await flushPromises()
}

type View = Awaited<ReturnType<typeof start>>['view']

// The control a label names, the way a person finds a field.
const field = (view: View, label: string) => {
  const id = view.findAll('label').find((l) => l.text() === label)!.attributes('for')
  return view.get<HTMLInputElement>(`[id="${id}"]`)
}
const radio = (view: View, value: string) => view.get<HTMLInputElement>(`input[type="radio"][value="${value}"]`)

async function submit(view: View) {
  await view.get('form').trigger('submit')
  await flushPromises()
}

async function fillRequired(view: View, name = 'Asha Patel') {
  await field(view, 'Name').setValue(name)
  await radio(view, 'female').setValue()
}

const AGE_ERROR = 'Enter age in whole years, from 0 to 120, or leave it empty.'

test('the five fields are in order, blank, with focus on Name', async () => {
  const { view } = await start()
  expect(view.findAll('form label, form legend').map((l) => l.text())).toEqual([
    'Name',
    'Gender',
    'Male',
    'Female',
    'Other',
    'Age (optional)',
    'Mobile no. (optional)',
    'Address (optional)',
  ])
  expect(view.findAll('input[type="radio"]:checked')).toHaveLength(0)
  expect(document.activeElement).toBe(field(view, 'Name').element)
  expect(field(view, 'Age (optional)').attributes()).toMatchObject({ type: 'text', inputmode: 'numeric' })
  expect(field(view, 'Mobile no. (optional)').attributes('inputmode')).toBe('tel')
  expect(field(view, 'Address (optional)').element.tagName).toBe('TEXTAREA')
  expect(view.text()).toContain('Whole years. Enter 0 for a baby.')
  expect(view.text()).not.toMatch(/blood|allerg|unit id/i)
  for (const label of ['Name', 'Age (optional)', 'Mobile no. (optional)', 'Address (optional)']) {
    expect(field(view, label).attributes('autocomplete')).toBe('off')
  }
})

test('an empty form shows both errors and focuses Name; with a name, focus goes to Gender', async () => {
  const { view, register } = await start()
  field(view, 'Name').element.blur()
  await submit(view)
  expect(view.text()).toContain('Enter the name.')
  expect(view.text()).toContain('Choose a gender.')
  expect(document.activeElement).toBe(field(view, 'Name').element)
  const described = view.get('fieldset').attributes('aria-describedby')
  expect(view.get(`[id="${described}"]`).text()).toBe('Choose a gender.')

  await field(view, 'Name').setValue('Asha')
  await submit(view)
  expect(document.activeElement).toBe(radio(view, 'male').element)
  expect(register).not.toHaveBeenCalled()
})

test.each(['   ', '\u0085'])('a name of only white space (%j) counts as empty', async (name) => {
  const { view, register } = await start()
  await fillRequired(view, name)
  field(view, 'Name').element.blur()
  await submit(view)
  expect(view.text()).toContain('Enter the name.')
  expect(document.activeElement).toBe(field(view, 'Name').element)
  expect(register).not.toHaveBeenCalled()
})

test('over-long text cannot be typed', async () => {
  const { view } = await start()
  expect(field(view, 'Name').attributes('maxlength')).toBe('200')
  expect(field(view, 'Mobile no. (optional)').attributes('maxlength')).toBe('64')
  expect(field(view, 'Address (optional)').attributes('maxlength')).toBe('1000')
})

test.each(['40.5', '-1', '121', '4o'])('age %j is refused at the Age field', async (age) => {
  const { view, register } = await start()
  await fillRequired(view)
  await field(view, 'Age (optional)').setValue(age)
  await submit(view)
  expect(view.text()).toContain(AGE_ERROR)
  expect(document.activeElement).toBe(field(view, 'Age (optional)').element)
  expect(register).not.toHaveBeenCalled()
})

test.each<[string, number | null]>([
  ['', null],
  ['0', 0],
  ['120', 120],
  [' 40 ', 40],
])('age %j is sent as %j', async (typed, sent) => {
  const { view, register } = await start()
  await fillRequired(view)
  await field(view, 'Age (optional)').setValue(typed)
  await submit(view)
  expect(register.mock.calls[0]![0].age).toBe(sent)
})

test('the adapter receives exactly the five values', async () => {
  const { view, register } = await start()
  await fillRequired(view)
  await field(view, 'Age (optional)').setValue('40')
  await field(view, 'Mobile no. (optional)').setValue('98765 43210')
  await field(view, 'Address (optional)').setValue('12 Station Road\nVasna')
  await submit(view)
  expect(register.mock.calls[0]![0]).toStrictEqual({
    fullName: 'Asha Patel',
    gender: 'female',
    age: 40,
    phone: '98765 43210',
    address: '12 Station Road\nVasna',
  })
})

test.each(['Name', 'Age (optional)', 'Mobile no. (optional)', 'Female'])('Enter on %s submits once', async (label) => {
  const { view, register } = await start()
  await fillRequired(view)
  const target = label === 'Female' ? radio(view, 'female') : field(view, label)
  await target.trigger('keydown', { key: 'Enter' })
  await flushPromises()
  expect(register).toHaveBeenCalledOnce()
})

test('Enter in Address, or while an input method is composing, does not submit', async () => {
  const { view, register } = await start()
  await fillRequired(view)
  await field(view, 'Address (optional)').trigger('keydown', { key: 'Enter' })
  await field(view, 'Name').trigger('keydown', { key: 'Enter', isComposing: true })
  await flushPromises()
  expect(register).not.toHaveBeenCalled()
})

test('a corrected field loses its error on the next submit', async () => {
  const { view } = await start()
  await field(view, 'Age (optional)').setValue('200')
  await submit(view)
  await fillRequired(view)
  await field(view, 'Age (optional)').setValue('200')
  await submit(view)
  expect(view.text()).not.toContain('Enter the name.')
  expect(view.text()).not.toContain('Choose a gender.')
  expect(view.text()).toContain(AGE_ERROR)
})

const VALUES = {
  Name: 'Asha Patel',
  'Age (optional)': '40',
  'Mobile no. (optional)': '98765 43210',
  'Address (optional)': '12 Station Road',
}
async function fillAll(view: View) {
  for (const [label, value] of Object.entries(VALUES)) await field(view, label).setValue(value)
  await radio(view, 'female').setValue()
}

const button = (view: View, text: string) => view.findAll('button').find((b) => b.text() === text)!
const dialog = (view: View) => view.find('[role="dialog"]')

async function back(view: View) {
  await button(view, 'Back to patients').trigger('click')
  await flushPromises()
}

async function press(view: View, text: string) {
  await button(view, text).trigger('click')
  await flushPromises()
}

test('while saving, everything is disabled and a second submit does nothing', async () => {
  const adapter = new MemoryAdapter()
  vi.spyOn(adapter, 'registerPatient').mockReturnValue(new Promise(() => {}))
  const { view } = await start(adapter)
  await fillAll(view)
  // Twice before the page can redraw, like a double Enter.
  view.get('form').trigger('submit')
  await submit(view)
  await submit(view)
  expect(adapter.registerPatient).toHaveBeenCalledOnce()
  for (const label of Object.keys(VALUES)) expect(field(view, label).element.disabled).toBe(true)
  expect(view.get('fieldset').element.disabled).toBe(true)
  expect(button(view, 'Back to patients').element.hasAttribute('disabled')).toBe(true)
  expect(button(view, 'Saving…').element.hasAttribute('disabled')).toBe(true)
})

test('a save opens the new case file without asking, and Back does not return to the form', async () => {
  const { view, router, register } = await start()
  await fromHome(router)
  await fillAll(view)
  await submit(view)
  const id = await register.mock.results[0]!.value
  expect(router.currentRoute.value).toMatchObject({ name: 'patient', params: { id } })
  expect(dialog(view).exists()).toBe(false)
  router.back()
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('home')
})

test('a failed save says so, keeps everything typed and can be repeated', async () => {
  const adapter = new MemoryAdapter()
  const { view, router, register } = await start(adapter)
  register.mockRejectedValueOnce(new AdapterError('internal'))
  await fillAll(view)
  field(view, 'Name').element.blur()
  await submit(view)
  expect(view.get('[role="alert"]').text()).toBe('The patient was not saved. Try again.')
  for (const [label, value] of Object.entries(VALUES)) {
    expect(field(view, label).element.value).toBe(value)
    expect(field(view, label).element.disabled).toBe(false)
  }
  expect(radio(view, 'female').element.checked).toBe(true)
  expect(view.get('fieldset').element.disabled).toBe(false)
  expect(document.activeElement).toBe(field(view, 'Name').element)

  await submit(view)
  expect(router.currentRoute.value.name).toBe('patient')
})

test('Back leaves an untouched form, or one changed and changed back, at once', async () => {
  const untouched = await start()
  await back(untouched.view)
  expect(untouched.router.currentRoute.value.name).toBe('home')

  const { view, router } = await start()
  await field(view, 'Name').setValue('Asha')
  await field(view, 'Name').setValue('')
  await back(view)
  expect(router.currentRoute.value.name).toBe('home')
})

test.each(['the button', 'Esc'])('Back on a changed form asks, and %s keeps editing', async (how) => {
  const { view, router } = await start()
  await field(view, 'Address (optional)').setValue('12 Station Road')
  await back(view)
  expect(dialog(view).get('h2').text()).toBe('Discard what you typed?')
  expect(document.activeElement).toBe(button(view, 'Keep editing').element)
  if (how === 'Esc') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  else await button(view, 'Keep editing').trigger('click')
  await flushPromises()
  expect(dialog(view).exists()).toBe(false)
  expect(router.currentRoute.value.name).toBe('patient-new')
  expect(field(view, 'Address (optional)').element.value).toBe('12 Station Road')
})

test('Discard goes to Home, and history Back asks too', async () => {
  const { view, router } = await start()
  await fromHome(router)
  await radio(view, 'other').setValue()
  router.back()
  await flushPromises()
  expect(dialog(view).exists()).toBe(true)
  await press(view, 'Keep editing')
  await back(view)
  await press(view, 'Discard')
  expect(router.currentRoute.value.name).toBe('home')
})

test('leaving never asks once the session is no longer unlocked', async () => {
  const { view, router } = await start()
  await field(view, 'Name').setValue('Asha')
  setSession({ kind: 'locked', clinicId: 'vasna' })
  await router.push('/login')
  expect(router.currentRoute.value.name).toBe('login')
})
