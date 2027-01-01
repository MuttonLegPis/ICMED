import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { AdapterError, adapterKey, type Patient } from '../adapters/DataAdapter'
import { MemoryAdapter, type MemoryOptions } from '../adapters/memory'
import App from '../App.vue'
import { createAppRouter } from '../router'
import { useSession } from '../session'
import { saving } from '../shortcuts'

enableAutoUnmount(afterEach)
afterEach(() => vi.restoreAllMocks())

const asha: Patient = {
  id: 'a',
  clinicId: 'vasna',
  patientCode: 'VAS-0001',
  fullName: 'Asha Patel',
  gender: 'female',
  age: null,
  ageRecordedOn: null,
  phone: null,
  address: null,
  openedDate: null,
  duplicateCode: false,
}
const stored = { name: 'Asha Clinic', address: 'Station Road', phone: '98765' }

async function start(options: MemoryOptions = {}, prepare: (adapter: MemoryAdapter) => void = () => {}) {
  const adapter = new MemoryAdapter({ patients: [{ ...asha }], header: { ...stored }, ...options })
  vi.spyOn(adapter, 'getSession').mockResolvedValue({ kind: 'unlocked', clinicId: 'vasna', notice: null })
  let close!: () => Promise<boolean>
  vi.spyOn(adapter, 'onCloseRequested').mockImplementation(async (mayClose) => {
    close = mayClose
    return () => {}
  })
  prepare(adapter)
  const router = createAppRouter()
  const app = mount(App, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  await flushPromises()
  await router.push({ name: 'settings' })
  await flushPromises()

  const button = (label: string) => app.findAll('button').find((b) => b.text() === label)!
  const click = async (label: string) => {
    await button(label).trigger('click')
    await flushPromises()
  }
  const fields = () => app.findAll<HTMLInputElement>('form input, form textarea')
  const values = () => fields().map((f) => f.element.value)
  const type = async (at: number, value: string) => {
    await fields()[at].setValue(value)
    await flushPromises()
  }
  const submit = async () => {
    await app.get('form').trigger('submit')
    await flushPromises()
  }
  const status = () => app.get('main [role="status"]').text()
  const alert = () => app.find('main [role="alert"]')
  const dialogs = () => app.findAll('[role="dialog"]').map((d) => d.get('h2').text())
  const focused = () => document.activeElement as HTMLElement
  const press = async (code: string) => {
    const event = new KeyboardEvent('keydown', { code, ctrlKey: true, bubbles: true, cancelable: true })
    focused().dispatchEvent(event)
    await flushPromises()
  }
  const route = () => router.currentRoute.value.name
  const closing = async () => {
    const asked = close()
    await flushPromises()
    return { asked }
  }
  return { app, adapter, router, button, click, fields, values, type, submit, status, alert, dialogs, focused, press, route, closing }
}

describe('the page', () => {
  test('before the answer there is the frame and no form', async () => {
    const page = await start({}, (a) => vi.spyOn(a, 'getClinicHeader').mockReturnValue(new Promise(() => {})))
    expect(page.app.get('h1').text()).toBe('Settings')
    expect(page.app.find('header').exists()).toBe(true)
    expect(page.button('Back')).toBeDefined()
    expect(page.app.find('form').exists()).toBe(false)
    expect(page.focused()).toBe(page.app.get('h1').element)
  })

  test('then the stored header, with the labels and limits, and Clinic name in focus', async () => {
    const page = await start()
    expect(page.app.get('h2').text()).toBe('Clinic header')
    expect(page.app.text()).toContain('Printed at the top of the page from this PC. The other unit sets its own.')
    expect(page.app.findAll('form label').map((l) => l.text())).toEqual(['Clinic name', 'Address', 'Phone'])
    expect(page.values()).toEqual(['Asha Clinic', 'Station Road', '98765'])
    const [name, address, phone] = page.fields().map((f) => f.element)
    expect([name.tagName, address.tagName, phone.tagName]).toEqual(['INPUT', 'TEXTAREA', 'INPUT'])
    expect([name.maxLength, address.maxLength, phone.maxLength]).toEqual([200, 1000, 64])
    expect([address.getAttribute('rows'), phone.getAttribute('inputmode')]).toEqual(['3', 'tel'])
    expect(page.focused()).toBe(name)
    expect(page.button('Save settings').classes()).toContain('primary')
    expect(page.status()).toBe('')
  })

  test.each(['the button', 'Ctrl+S', 'Enter in Clinic name', 'Enter in Phone'])('%s saves', async (way) => {
    const page = await start()
    const save = vi.spyOn(page.adapter, 'saveClinicHeader')
    await page.type(0, 'New name')
    if (way === 'the button') {
      expect(page.button('Save settings').attributes('type')).toBe('submit')
      await page.submit()
    } else if (way === 'Ctrl+S') await page.press('KeyS')
    else {
      await page.fields()[way.endsWith('Phone') ? 2 : 0].trigger('keydown', { key: 'Enter' })
      await flushPromises()
    }
    expect(save).toHaveBeenCalledExactlyOnceWith({ ...stored, name: 'New name' })
    expect(page.status()).toBe('Saved')
  })

  test('Enter in Address makes a new line', async () => {
    const page = await start()
    const save = vi.spyOn(page.adapter, 'saveClinicHeader')
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    page.fields()[1].element.dispatchEvent(enter)
    await flushPromises()
    expect(enter.defaultPrevented).toBe(false)
    expect(save).not.toHaveBeenCalled()
  })

  test('is disabled while saving, then shows the trimmed values and Saved, until a field changes', async () => {
    const page = await start()
    let answer!: () => void
    const save = page.adapter.saveClinicHeader.bind(page.adapter)
    const held = vi.spyOn(page.adapter, 'saveClinicHeader').mockImplementation(async (header) => {
      await new Promise<void>((resolve) => (answer = resolve))
      return save(header)
    })
    await page.type(0, '  New name  ')
    await page.submit()
    await page.submit()
    expect(held).toHaveBeenCalledOnce()
    expect(page.button('Saving…').attributes('disabled')).toBeDefined()
    expect(page.fields().every((f) => f.element.disabled)).toBe(true)
    expect(page.button('Settings').attributes('disabled')).toBeDefined()
    expect(saving.value).toBe(true)

    answer()
    await flushPromises()
    expect(saving.value).toBe(false)
    expect(page.values()[0]).toBe('New name')
    expect(page.fields().some((f) => f.element.disabled)).toBe(false)
    expect(page.status()).toBe('Saved')
    expect(page.adapter.saved.header.name).toBe('New name')

    await page.type(2, '1')
    expect(page.status()).toBe('')
  })

  test('a failed save says so and keeps what was typed', async () => {
    const page = await start({ errors: { saveClinicHeader: new AdapterError('internal') } })
    await page.type(0, 'New name')
    await page.submit()
    expect(page.alert().text()).toBe('The settings were not saved. Try again.')
    expect(page.values()[0]).toBe('New name')
    expect(page.button('Save settings').attributes('disabled')).toBeUndefined()
    expect(page.status()).toBe('')
  })

  test('a failed load shows no form, only Try again', async () => {
    const page = await start({}, (a) =>
      vi.spyOn(a, 'getClinicHeader').mockRejectedValueOnce(new AdapterError('internal')),
    )
    const save = vi.spyOn(page.adapter, 'saveClinicHeader')
    expect(page.alert().text()).toBe('Could not load settings.')
    expect(page.app.find('form').exists()).toBe(false)
    await page.press('KeyS')
    expect(save).not.toHaveBeenCalled()
    await page.click('Try again')
    expect(page.alert().exists()).toBe(false)
    expect(page.values()[0]).toBe('Asha Clinic')
    expect(page.focused()).toBe(page.fields()[0].element)
  })
})

type Page = Awaited<ReturnType<typeof start>>

/** Each way out, and where it leads once the typed text is discarded. */
const WAYS: [string, (page: Page) => Promise<unknown>, string][] = [
  ['Back', (page) => page.click('Back'), 'home'],
  ['Home', (page) => page.click('Home'), 'home'],
  ['Trash', (page) => page.click('Trash'), 'trash'],
  [
    'a search result',
    async (page) => {
      await page.press('KeyK')
      await page.app.get('[role="dialog"] input').setValue('asha')
      await flushPromises()
      await page.app.get('[role="option"]').trigger('click')
      await flushPromises()
    },
    'patient',
  ],
]

describe('typed settings are not lost silently', () => {
  test.each(WAYS)('%s asks first', async (_, leave, to) => {
    const page = await start()
    await page.type(0, 'New name')
    await leave(page)
    expect(page.dialogs()).toEqual(['Discard what you typed?'])
    expect(page.focused()).toBe(page.button('Keep editing').element)
    await page.click('Keep editing')
    expect(page.route()).toBe('settings')
    expect(page.values()[0]).toBe('New name')

    await leave(page)
    await page.click('Discard')
    expect(page.route()).toBe(to)
  })

  test.each(WAYS)('%s does not ask when nothing changed', async (_, leave, to) => {
    const page = await start()
    await leave(page)
    expect(page.dialogs()).toEqual([])
    expect(page.route()).toBe(to)
  })

  test('nor after a save', async () => {
    const page = await start()
    await page.type(0, 'New name')
    await page.submit()
    await page.click('Back')
    expect(page.route()).toBe('home')
  })

  test('the window X asks, and closes only on Discard', async () => {
    const page = await start()
    expect(await (await page.closing()).asked).toBe(true)
    await page.type(0, 'New name')

    const kept = await page.closing()
    expect(page.dialogs()).toEqual(['Discard what you typed?'])
    expect(page.focused()).toBe(page.button('Keep editing').element)
    await page.click('Keep editing')
    expect(await kept.asked).toBe(false)

    const gone = await page.closing()
    await page.click('Discard')
    expect(await gone.asked).toBe(true)
  })

  test('the window X no longer asks once the page is left', async () => {
    const page = await start()
    await page.type(0, 'New name')
    await page.click('Back')
    await page.click('Discard')
    expect(await (await page.closing()).asked).toBe(true)
    expect(page.dialogs()).toEqual([])
  })

  test('a locked app is not held here', async () => {
    const page = await start()
    await page.type(0, 'New name')
    useSession().setSession({ kind: 'locked', clinicId: 'vasna' })
    await flushPromises()
    expect(page.dialogs()).toEqual([])
    expect(page.route()).toBe('login')
  })
})

test('the Settings button is marked on its own page, and a press does nothing', async () => {
  const page = await start()
  expect(page.button('Settings').attributes('aria-current')).toBe('page')
  expect(page.button('Trash').attributes('aria-current')).toBeUndefined()
  await page.type(0, 'New name')
  await page.click('Settings')
  expect(page.dialogs()).toEqual([])
  expect(page.values()[0]).toBe('New name')
})
