import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RouterView } from 'vue-router'
import { AdapterError, adapterKey, type Patient, type PatientMatches } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import { istToday } from '../ist-date'
import { createAppRouter } from '../router'
import { useSession } from '../session'

const { setSession } = useSession()
const mounted: { unmount(): void }[] = []

beforeEach(() => setSession({ kind: 'unlocked', clinicId: 'vasna', notice: null }))
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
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

test('a field loses its error as soon as it changes, and the others keep theirs', async () => {
  const { view } = await start()
  await field(view, 'Age (optional)').setValue('200')
  await submit(view)
  for (const text of ['Enter the name.', 'Choose a gender.', AGE_ERROR]) expect(view.text()).toContain(text)

  await field(view, 'Name').setValue('Asha')
  expect(view.text()).not.toContain('Enter the name.')
  expect(field(view, 'Name').attributes('aria-invalid')).toBeUndefined()
  expect(view.text()).toContain('Choose a gender.')
  expect(view.text()).toContain(AGE_ERROR)

  await radio(view, 'female').setValue()
  expect(view.text()).not.toContain('Choose a gender.')
  expect(view.get('fieldset').attributes('aria-describedby')).toBeUndefined()
  expect(view.text()).toContain(AGE_ERROR)

  await field(view, 'Age (optional)').setValue('20')
  expect(view.text()).not.toContain(AGE_ERROR)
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

const patient = (n: number, fullName: string, more: Partial<Patient> = {}): Patient => ({
  id: `p${n}`,
  clinicId: 'vasna',
  patientCode: `VAS-${String(n).padStart(4, '0')}`,
  fullName,
  gender: 'female',
  age: null,
  ageRecordedOn: null,
  phone: null,
  address: null,
  openedDate: null,
  duplicateCode: false,
  ...more,
})
const found = (matches: Partial<PatientMatches> = {}): PatientMatches => ({
  sameMobile: [],
  similarName: [],
  moreSimilar: 0,
  ...matches,
})

// Fake timers for the debounce only; flushPromises keeps working.
async function startMatching(matches = found(), adapter = new MemoryAdapter()) {
  const started = await start(adapter)
  const find = vi.spyOn(adapter, 'findPatientMatches').mockResolvedValue(matches)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  return { ...started, find }
}

async function wait(ms = 250) {
  await vi.advanceTimersByTimeAsync(ms)
  await flushPromises()
}

async function typeName(view: View, name: string) {
  await field(view, 'Name').setValue(name)
  await wait()
}

const status = (view: View) => view.get('main [role="status"]').text()
// The copy of the count above Save, for when the panel has wrapped below the form.
const countAboveSave = (view: View) => view.find('form [aria-hidden="true"]')

test('one check runs 250 ms after typing stops, and none for a blank name and mobile', async () => {
  const { view, find } = await startMatching(found({ similarName: [patient(1, 'Asha Patel')] }))
  await field(view, 'Name').setValue('Asha')
  await wait(200)
  await field(view, 'Name').setValue('Asha Patel')
  await wait(249)
  expect(find).not.toHaveBeenCalled()
  await wait(1)
  expect(find.mock.calls).toEqual([['Asha Patel', '']])

  await field(view, 'Mobile no. (optional)').setValue('98765 43210')
  await wait()
  expect(find.mock.calls[1]).toEqual(['Asha Patel', '98765 43210'])

  await field(view, 'Name').setValue('  ')
  await field(view, 'Mobile no. (optional)').setValue('')
  await wait()
  expect(find).toHaveBeenCalledTimes(2)
  expect(view.text()).not.toContain('Asha Patel')
  expect(status(view)).toBe('')
})

test('the newest text wins, and results stay until a newer answer', async () => {
  const { view, find } = await startMatching()
  const answers: ((matches: PatientMatches) => void)[] = []
  find.mockImplementation(() => new Promise((resolve) => answers.push(resolve)))
  const answer = async (n: number, name: string) => {
    answers[n]!(found({ similarName: [patient(n + 1, name)] }))
    await flushPromises()
  }

  await typeName(view, 'first')
  await answer(0, 'First Match')
  await typeName(view, 'second')
  expect(view.text()).toContain('First Match')
  await typeName(view, 'third')
  await answer(2, 'Third Match')
  await answer(1, 'Second Match')
  expect(view.text()).toContain('Third Match')
  expect(view.text()).not.toContain('Second Match')
})

test('leaving within 250 ms runs no check', async () => {
  const { view, router, find } = await startMatching()
  await field(view, 'Name').setValue('Asha')
  setSession({ kind: 'locked', clinicId: 'vasna' })
  await router.push('/login')
  await wait()
  expect(find).not.toHaveBeenCalled()
})

test('one match has a singular heading, its group, details and a named button', async () => {
  const match = patient(12, 'Asha Patel', { age: 40, phone: '9876543210' })
  const { view } = await startMatching(found({ sameMobile: [match] }))
  await typeName(view, 'Asha')
  expect(view.get('h2').text()).toBe('Possible existing patient')
  expect(view.findAll('h3').map((h) => h.text())).toEqual(['Same mobile number'])
  expect(view.get('li').text()).toContain('Asha Patel')
  expect(view.get('li').text()).toContain('VAS-0012 · 40 yrs · Female · 9876543210')
  expect(button(view, 'Open file').attributes('aria-label')).toBe('Open file for Asha Patel, VAS-0012')
  expect(status(view)).toBe('1 possible match')
  expect(countAboveSave(view).text()).toBe('1 possible match')
})

test('several matches are grouped, and the status counts the rest too', async () => {
  const similar = [2, 3, 4, 5, 6].map((n) => patient(n, `Asha Patel ${n}`))
  const { view } = await startMatching(
    found({ sameMobile: [patient(1, 'Mina Patel')], similarName: similar, moreSimilar: 2 }),
  )
  await typeName(view, 'Asha Patel')
  expect(view.get('h2').text()).toBe('Possible existing patients')
  expect(view.findAll('h3').map((h) => h.text())).toEqual(['Same mobile number', 'Similar name'])
  expect(view.findAll('li')).toHaveLength(6)
  expect(view.text()).toContain('and 2 more with a similar name')
  expect(status(view)).toBe('8 possible matches')
  expect(countAboveSave(view).text()).toBe('8 possible matches')
})

test('no matches leave the panel blank', async () => {
  const { view } = await startMatching()
  await typeName(view, 'Asha Patel')
  expect(view.find('h2').exists()).toBe(false)
  expect(status(view)).toBe('')
  expect(countAboveSave(view).exists()).toBe(false)
})

test('Open file opens that case file without asking, and Back goes to Home', async () => {
  const adapter = new MemoryAdapter({ patients: [patient(1, 'Asha Patel')] })
  const { view, router } = await start(adapter)
  await fromHome(router)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await typeName(view, 'patel asha')
  await press(view, 'Open file')
  expect(dialog(view).exists()).toBe(false)
  expect(router.currentRoute.value).toMatchObject({ name: 'patient', params: { id: 'p1' } })
  router.back()
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('home')
})

test('with matches showing, Save patient registers without a question', async () => {
  const { view, router, register } = await startMatching(found({ similarName: [patient(1, 'Asha Patel')] }))
  await fillRequired(view)
  await wait()
  await submit(view)
  expect(register).toHaveBeenCalledOnce()
  expect(dialog(view).exists()).toBe(false)
  expect(router.currentRoute.value.name).toBe('patient')
})

test('a failed check says so and Save still works', async () => {
  const { view, router, find } = await startMatching()
  find.mockRejectedValue(new AdapterError('internal'))
  await fillRequired(view)
  await wait()
  expect(view.get('[role="alert"]').text()).toBe('Could not check for existing patients. You can still save.')
  expect(status(view)).toBe('')
  expect(countAboveSave(view).exists()).toBe(false)
  await submit(view)
  expect(router.currentRoute.value.name).toBe('patient')
})

test('Open file comes after Save patient, and is disabled while saving', async () => {
  const { view, register } = await startMatching(found({ similarName: [patient(1, 'Asha Patel')] }))
  register.mockReturnValue(new Promise(() => {}))
  await fillRequired(view)
  await wait()
  const buttons = view.findAll('button').map((b) => b.text())
  expect(buttons[buttons.indexOf('Save patient') + 1]).toBe('Open file')
  await submit(view)
  expect(button(view, 'Open file').element.hasAttribute('disabled')).toBe(true)
})

// Typed two years ago, so the age shown is two more than the age stored.
const stored = (changes: Partial<Patient> = {}) =>
  patient(12, 'Asha Patel', {
    age: 40,
    ageRecordedOn: `${Number(istToday().slice(0, 4)) - 2}-01-01`,
    phone: '9876543210',
    address: '12 Station Road',
    ...changes,
  })

// Reached from the case file, as in the app.
async function startEdit(changes: Partial<Patient> = {}, adapter = new MemoryAdapter({ patients: [stored(changes)] })) {
  const router = createAppRouter()
  const view = mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  await router.push('/home')
  await router.push('/patients/p12')
  await router.push('/patients/p12/edit')
  await flushPromises()
  return { view, router, adapter, update: vi.spyOn(adapter, 'updatePatient') }
}

const caseFile = { name: 'patient', params: { id: 'p12' } }

test('the edit form shows the stored details, the current age and the code as text', async () => {
  const { view } = await startEdit()
  expect(view.get('h1').text()).toBe('Edit patient')
  expect(button(view, 'Back to case file')).toBeDefined()
  expect(button(view, 'Save changes')).toBeDefined()
  expect(view.text()).toContain('VAS-0012')
  expect(view.findAll('input').map((i) => i.element.value)).not.toContain('VAS-0012')
  expect(view.text()).not.toContain('Duplicate code')
  expect(field(view, 'Name').element.value).toBe('Asha Patel')
  expect(radio(view, 'female').element.checked).toBe(true)
  expect(field(view, 'Age (optional)').element.value).toBe('42')
  expect(field(view, 'Mobile no. (optional)').element.value).toBe('9876543210')
  expect(field(view, 'Address (optional)').element.value).toBe('12 Station Road')
  expect(document.activeElement).toBe(field(view, 'Name').element)
})

test('there is no form to save until the patient has arrived', async () => {
  const adapter = new MemoryAdapter()
  vi.spyOn(adapter, 'getPatient').mockReturnValue(new Promise(() => {}))
  const { view } = await startEdit({}, adapter)
  expect(view.get('h1').text()).toBe('Edit patient')
  expect(view.find('form').exists()).toBe(false)
  expect(button(view, 'Back to case file')).toBeDefined()
})

test.each<[string, [string, string][], boolean, number | null]>([
  ['only the address changed', [['Address (optional)', '2 New Road']], true, 42],
  [
    'the age changed and typed back',
    [
      ['Age (optional)', '7'],
      ['Age (optional)', ' 42 '],
    ],
    true,
    42,
  ],
  ['the age changed', [['Age (optional)', '43']], false, 43],
  ['the age cleared', [['Age (optional)', '']], false, null],
])('with %s, keepAge and the age sent follow', async (_how, typed, keepAge, age) => {
  const { view, update } = await startEdit()
  for (const [label, value] of typed) await field(view, label).setValue(value)
  await submit(view)
  expect(update).toHaveBeenCalledOnce()
  const [id, input, kept] = update.mock.calls[0]!
  expect([id, input.age, kept]).toEqual(['p12', age, keepAge])
})

test.each<[string, [string, string][]]>([
  ['nothing typed', []],
  [
    'a name changed and typed back',
    [
      ['Name', 'Asha Shah'],
      ['Name', 'Asha Patel'],
    ],
  ],
])('Save changes with %s writes nothing and returns as a save does', async (_how, typed) => {
  const { view, router, update } = await startEdit()
  for (const [label, value] of typed) await field(view, label).setValue(value)
  await submit(view)
  expect(update).not.toHaveBeenCalled()
  expect(dialog(view).exists()).toBe(false)
  expect(view.find('[role="alert"]').exists()).toBe(false)
  expect(router.currentRoute.value).toMatchObject(caseFile)
  await back(view)
  expect(router.currentRoute.value.name).toBe('home')
})

test('an unchanged form opened before the other unit’s edit arrived overwrites nothing', async () => {
  const { view, router, adapter, update } = await startEdit()
  await adapter.updatePatient(
    'p12',
    { fullName: 'Asha Shah', gender: 'female', age: null, phone: '', address: '2 New Road' },
    false,
  )
  update.mockClear()
  await submit(view)
  expect(update).not.toHaveBeenCalled()
  expect(router.currentRoute.value).toMatchObject(caseFile)
  expect(view.get('h1').text()).toBe('Asha Shah')
  expect(view.text()).toContain('2 New Road')
})

test('a save keeps the other unit’s change in every field that was not touched', async () => {
  const { view, adapter, update } = await startEdit()
  await adapter.updatePatient(
    'p12',
    { fullName: 'Asha Shah', gender: 'other', age: null, phone: '9000000000', address: '2 New Road' },
    false,
  )
  update.mockClear()
  await field(view, 'Address (optional)').setValue('3 Lake Road')
  await submit(view)
  await expect(adapter.getPatient('p12')).resolves.toMatchObject({
    fullName: 'Asha Shah',
    gender: 'other',
    phone: '9000000000',
    address: '3 Lake Road',
  })
  expect(update.mock.calls[0]![2]).toBe(true)
})

test('an edit of a patient moved to Trash meanwhile is still saved', async () => {
  const { view, adapter, update } = await startEdit()
  await adapter.updatePatient(
    'p12',
    { fullName: 'Asha Shah', gender: 'female', age: null, phone: '9000000000', address: '12 Station Road' },
    true,
  )
  await adapter.deleteCaseFile('p12')
  update.mockClear()
  await field(view, 'Address (optional)').setValue('3 Lake Road')
  await submit(view)
  expect(update).toHaveBeenCalledOnce()
  const [row] = await adapter.listTrash()
  await adapter.restore(row!.groupId)
  await expect(adapter.getPatient('p12')).resolves.toMatchObject({
    fullName: 'Asha Shah',
    phone: '9000000000',
    address: '3 Lake Road',
  })
})

test('a blank stored name is stopped at its field although nothing was changed', async () => {
  const { view, router, update } = await startEdit({ fullName: '  ' })
  await submit(view)
  expect(view.text()).toContain('Enter the name.')
  expect(update).not.toHaveBeenCalled()
  expect(router.currentRoute.value.name).toBe('patient-edit')
})

test('an unchanged age above 120 can be saved, and a changed one is checked', async () => {
  const { view, router, update } = await startEdit({ age: 130 })
  await field(view, 'Address (optional)').setValue('2 New Road')
  await field(view, 'Age (optional)').setValue('133')
  await submit(view)
  expect(view.text()).toContain(AGE_ERROR)
  expect(update).not.toHaveBeenCalled()
  await field(view, 'Age (optional)').setValue('132')
  await submit(view)
  expect(update.mock.calls[0]![2]).toBe(true)
  expect(router.currentRoute.value).toMatchObject(caseFile)
})

test('a blank name and an unknown stored gender are stopped at their fields', async () => {
  const { view, update } = await startEdit({ gender: 'unknown' })
  expect(view.findAll('input[type="radio"]:checked')).toHaveLength(0)
  await submit(view)
  expect(view.text()).toContain('Choose a gender.')
  await field(view, 'Name').setValue('   ')
  await radio(view, 'male').setValue()
  await submit(view)
  expect(view.text()).toContain('Enter the name.')
  expect(update).not.toHaveBeenCalled()
})

test('a code that another patient has is tagged on the edit form', async () => {
  const { view } = await startEdit({ duplicateCode: true })
  expect(view.text()).toContain('VAS-0012 Duplicate code')
})

test('Save changes opens the case file with the new details, and Back to patients goes Home', async () => {
  const { view, router } = await startEdit()
  await field(view, 'Name').setValue('Asha Shah')
  await submit(view)
  expect(dialog(view).exists()).toBe(false)
  expect(router.currentRoute.value).toMatchObject(caseFile)
  expect(view.get('h1').text()).toBe('Asha Shah')
  await back(view)
  expect(router.currentRoute.value.name).toBe('home')
})

test('a failed edit says so and keeps everything typed', async () => {
  const { view, router, update } = await startEdit()
  update.mockRejectedValueOnce(new AdapterError('internal'))
  await field(view, 'Name').setValue('Asha Shah')
  await submit(view)
  expect(view.get('[role="alert"]').text()).toBe('The patient was not saved. Try again.')
  expect(field(view, 'Name').element.value).toBe('Asha Shah')
  expect(router.currentRoute.value.name).toBe('patient-edit')
})

test('Back to case file leaves an unchanged form at once', async () => {
  const { view, router } = await startEdit()
  await press(view, 'Back to case file')
  expect(router.currentRoute.value).toMatchObject(caseFile)
})

test('Back to case file asks about changes, and Discard leaves the patient as it was', async () => {
  const { view, router, update } = await startEdit()
  await field(view, 'Name').setValue('Asha Shah')
  await press(view, 'Back to case file')
  expect(dialog(view).exists()).toBe(true)
  await press(view, 'Discard')
  expect(router.currentRoute.value).toMatchObject(caseFile)
  expect(view.get('h1').text()).toBe('Asha Patel')
  expect(update).not.toHaveBeenCalled()
})

test('the edit form never checks for existing patients', async () => {
  const adapter = new MemoryAdapter({ patients: [stored()] })
  const find = vi.spyOn(adapter, 'findPatientMatches')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const { view } = await startEdit({}, adapter)
  await typeName(view, 'Asha Shah')
  expect(find).not.toHaveBeenCalled()
  expect(view.find('main [role="status"]').exists()).toBe(false)
  expect(view.get('header').text()).toContain('Synced · just now')
  expect(countAboveSave(view).exists()).toBe(false)
})

test('a patient who cannot be loaded says so and leads back to the list', async () => {
  const { view, router } = await startEdit({}, new MemoryAdapter({ errors: { getPatient: new AdapterError('internal') } }))
  expect(view.get('h1').text()).toBe('This case file could not be opened.')
  expect(document.activeElement).toBe(view.get('h1').element)
  expect(view.find('form').exists()).toBe(false)
  await back(view)
  expect(router.currentRoute.value.name).toBe('home')
})

test('a leave that is refused does not scroll the form to the top', async () => {
  const { view, router } = await start()
  await field(view, 'Name').setValue('Asha Patel')
  const scroll = vi.spyOn(window, 'scrollTo')
  void router.push('/home')
  await flushPromises()
  await view.findAll('[role="dialog"] button').find((b) => b.text() === 'Keep editing')!.trigger('click')
  await flushPromises()
  expect(scroll).not.toHaveBeenCalled()
})
