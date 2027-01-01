import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest'
import { AdapterError, adapterKey, type AdapterErrorCode, type SyncStatus } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import App from '../App.vue'
import { createAppRouter } from '../router'
import { useSession } from '../session'
import { saving, searchOpen } from '../shortcuts'
import { useSyncStatus } from '../sync-status'
import type { Notice } from '../types/session'
import AppHeader from './AppHeader.vue'
import source from './AppHeader.vue?raw'

const { status, setStatus } = useSyncStatus()
const { setSession } = useSession()
const unlocked = (notice: Notice | null = null) => setSession({ kind: 'unlocked', clinicId: 'vasna', notice })
enableAutoUnmount(afterEach)

beforeEach(() => {
  setStatus(null)
  unlocked()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function adapterWith(changes: Partial<SyncStatus> = {}) {
  const adapter = new MemoryAdapter()
  adapter.syncStatus = { ...adapter.syncStatus, ...changes }
  return adapter
}

async function show(adapter: MemoryAdapter) {
  const header = mount(AppHeader, {
    attachTo: document.body,
    props: { clinicId: 'vasna' },
    global: { plugins: [createAppRouter()], provide: { [adapterKey as symbol]: adapter } },
  })
  await flushPromises()
  return header
}

async function wait(ms: number) {
  await vi.advanceTimersByTimeAsync(ms)
  await flushPromises()
}

type Header = Awaited<ReturnType<typeof show>>

const state = (header: Header) => header.get('.state')
const live = (header: Header) => header.get('[role="status"]')

describe('the state in words and shape', () => {
  test.each([
    [0, 'Synced · just now'],
    [59, 'Synced · just now'],
    [60, 'Synced · 1 min ago'],
    [119, 'Synced · 1 min ago'],
    [120, 'Synced · 2 mins ago'],
  ])('synced %i seconds ago', async (secondsSinceSync, text) => {
    const header = await show(adapterWith({ secondsSinceSync }))
    expect(state(header).text()).toBe(text)
  })

  test.each([
    [0, 'Syncing…'],
    [1, 'Syncing 1 change…'],
    [2, 'Syncing 2 changes…'],
  ])('syncing with %i waiting', async (waiting, text) => {
    const header = await show(adapterWith({ state: 'syncing', waiting }))
    expect(state(header).text()).toBe(text)
  })

  test.each<[SyncStatus['state'], string]>([
    ['synced', 'Synced · just now'],
    ['syncing', 'Syncing…'],
    ['offline', 'Offline — Saving locally'],
    ['notSyncing', 'Not syncing — saved on this PC'],
  ])('%s has its text, its own dot class and a hidden dot', async (name, text) => {
    const header = await show(adapterWith({ state: name }))
    expect(state(header).text()).toBe(text)
    expect(state(header).classes()).toEqual(['state', name])
    expect(state(header).get('.dot').attributes('aria-hidden')).toBe('true')
    expect(state(header).get('.dot').classes().includes('spinner')).toBe(name === 'syncing')
    // The VisitEditor tests look for this class.
    expect(header.find('.status').exists()).toBe(false)
  })

  test('the offline dot is orange, and red stays for what failed', async () => {
    // Vitest loads no component styles, so the component's own are put on the page.
    const style = document.head.appendChild(document.createElement('style'))
    style.textContent = `:root { --color-destructive: rgb(1, 0, 0); --color-status-offline: rgb(2, 0, 0) }
      ${source.split('<style scoped>')[1].split('</style>')[0]}`
    onTestFinished(() => style.remove())
    const red = 'rgb(1, 0, 0)'
    const orange = 'rgb(2, 0, 0)'
    const look = (header: Header, selector: string) => getComputedStyle(header.get(selector).element)

    const offline = await show(adapterWith({ state: 'offline', refused: ['Asha Patel'] }))
    expect(look(offline, '.state .dot').backgroundColor).toBe(orange)
    expect(look(offline, '.state').color).not.toBe(red)
    expect(look(offline, '.refused').color).toBe(red)

    const failed = await show(adapterWith({ state: 'notSyncing' }))
    expect(look(failed, '.state').color).toBe(red)
    expect(look(failed, '.state .dot').borderTopColor).toBe(red)
  })

  test.each<[SyncStatus['state'], boolean]>([
    ['synced', false],
    ['syncing', false],
    ['offline', true],
    ['notSyncing', true],
  ])('%s is announced: %s', async (name, announced) => {
    const header = await show(adapterWith({ state: name }))
    expect(live(header).text()).toBe(announced ? state(header).text() : '')
  })

  test('the right side is empty before the first answer, with the live region already there', async () => {
    const adapter = adapterWith()
    vi.spyOn(adapter, 'getSyncStatus').mockReturnValue(new Promise(() => {}))
    const header = await show(adapter)
    expect(header.get('.unit').text()).toBe('Vasna Unit')
    expect(header.get('.sync').text()).toBe('')
    expect(live(header).text()).toBe('')
    expect(header.findAll('button').map((b) => b.text())).toEqual(['Home', 'Search', 'Trash', 'Settings'])
  })
})

describe('reading the status', () => {
  test('a new status shows after the next poll, and a failed read keeps the last one', async () => {
    const adapter = adapterWith()
    const header = await show(adapter)
    adapter.syncStatus = { ...adapter.syncStatus, state: 'offline' }
    await wait(999)
    expect(state(header).text()).toBe('Synced · just now')
    await wait(1)
    expect(state(header).text()).toBe('Offline — Saving locally')

    vi.spyOn(adapter, 'getSyncStatus').mockRejectedValue(new AdapterError('internal'))
    await wait(3000)
    expect(state(header).text()).toBe('Offline — Saving locally')
  })

  test('an answer after unmount does nothing, and nothing is read any more', async () => {
    const adapter = adapterWith()
    let answer!: (s: SyncStatus) => void
    const read = vi.spyOn(adapter, 'getSyncStatus').mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const header = await show(adapter)
    header.unmount()
    answer(adapter.syncStatus)
    await wait(5000)
    expect(status.value).toBeNull()
    expect(read).toHaveBeenCalledOnce()
  })
})

const button = (header: Header) => header.get('.sync button')

async function press(header: Header) {
  await button(header).trigger('click')
}

describe('Sync Now', () => {
  const synced = () => new MemoryAdapter().syncStatus

  test('is a secondary button after the state', async () => {
    const header = await show(adapterWith())
    expect(button(header).text()).toBe('Sync Now')
    expect(button(header).classes()).toContain('secondary')
    expect(header.get('.sync').element.lastElementChild).toBe(button(header).element)
    expect(button(header).attributes('disabled')).toBeUndefined()
  })

  test('shows Syncing at once, for one second when the answer is immediate, and keeps focus', async () => {
    const adapter = adapterWith({ state: 'offline', waiting: 2 })
    const header = await show(adapter)
    const cycle = vi.spyOn(adapter, 'syncNow').mockImplementation(async () => (adapter.syncStatus = synced()))
    ;(button(header).element as HTMLButtonElement).focus()
    await press(header)
    expect(state(header).text()).toBe('Syncing 2 changes…')
    expect(header.find('.spinner').exists()).toBe(true)
    expect(live(header).text()).toBe('')
    expect(button(header).attributes('disabled')).toBeUndefined()

    await press(header)
    expect(cycle).toHaveBeenCalledOnce()

    await wait(999)
    expect(state(header).classes()).toContain('syncing')
    await wait(1)
    expect(state(header).text()).toBe('Synced · just now')
    expect(header.find('.spinner').exists()).toBe(false)
    expect(document.activeElement).toBe(button(header).element)
  })

  test('shows Syncing until an answer that takes 3 seconds, with the waiting count of the latest poll', async () => {
    const adapter = adapterWith({ state: 'offline', waiting: 2 })
    const header = await show(adapter)
    let answer!: (s: SyncStatus) => void
    vi.spyOn(adapter, 'syncNow').mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await press(header)
    adapter.syncStatus = { ...adapter.syncStatus, waiting: 1 }
    await wait(3000)
    expect(state(header).text()).toBe('Syncing 1 change…')

    adapter.syncStatus = synced()
    answer(adapter.syncStatus)
    await flushPromises()
    expect(state(header).text()).toBe('Synced · just now')
  })

  test('a failed cycle leaves the last status, and can be pressed again', async () => {
    const adapter = adapterWith({ state: 'offline' })
    const header = await show(adapter)
    const cycle = vi.spyOn(adapter, 'syncNow').mockRejectedValue(new AdapterError('internal'))
    await press(header)
    expect(state(header).text()).toBe('Syncing…')
    await wait(1000)
    expect(state(header).text()).toBe('Offline — Saving locally')
    await press(header)
    expect(cycle).toHaveBeenCalledTimes(2)
  })

  test('an answer after unmount does nothing', async () => {
    const adapter = adapterWith({ state: 'offline' })
    const header = await show(adapter)
    vi.spyOn(adapter, 'syncNow').mockResolvedValue(synced())
    await press(header)
    header.unmount()
    await wait(1000)
    expect(status.value?.state).toBe('offline')
  })
})

test('Search follows the unit name, and keeps the focus where it is', async () => {
  searchOpen.value = false
  const header = await show(adapterWith())
  const search = header.get('header > .unit + .buttons > .search')
  expect(search.text()).toBe('Search')
  expect(search.classes()).toContain('secondary')
  const down = new MouseEvent('mousedown', { cancelable: true })
  search.element.dispatchEvent(down)
  expect(down.defaultPrevented).toBe(true)
  await search.trigger('click')
  expect(searchOpen.value).toBe(true)
})

test('Search names its shortcut, and is disabled while a patient form saves', async () => {
  const header = await show(adapterWith())
  const search = header.get('header > .unit + .buttons > .search')
  expect(search.attributes()).toMatchObject({ title: 'Search (Ctrl+K)', 'aria-keyshortcuts': 'Control+K' })
  saving.value = true
  await flushPromises()
  expect(search.attributes('disabled')).toBeDefined()
  saving.value = false
  await flushPromises()
  expect(search.attributes('disabled')).toBeUndefined()
})

describe('a record that could not sync', () => {
  const message = (header: Header) => header.get('.refused')

  test.each<[string[], string]>([
    [['Asha Patel'], 'Not synced: a record for Asha Patel. Sync Now tries again.'],
    [['Asha Patel', 'Mina Shah', 'Ravi Desai'], 'Not synced: records for Asha Patel and 2 more. Sync Now tries again.'],
  ])('names %j', async (refused, text) => {
    const header = await show(adapterWith({ refused }))
    expect(message(header).text()).toBe(text)
    expect(message(header).get('.dot').attributes('aria-hidden')).toBe('true')
  })

  test('hides Synced while it shows', async () => {
    const header = await show(adapterWith({ refused: ['Asha Patel'] }))
    expect(header.find('.state').exists()).toBe(false)
    expect(header.text()).not.toContain('Synced ·')
  })

  test.each<[SyncStatus['state'], string]>([
    ['syncing', 'Syncing…'],
    ['offline', 'Offline — Saving locally'],
    ['notSyncing', 'Not syncing — saved on this PC'],
  ])('shows beside %s, inside the live region and before the state', async (name, text) => {
    const header = await show(adapterWith({ state: name, refused: ['Asha Patel'] }))
    expect(state(header).text()).toBe(text)
    expect(live(header).element.contains(message(header).element)).toBe(true)
    const order = message(header).element.compareDocumentPosition(state(header).element)
    expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  test('markup in a name shows as text', async () => {
    const name = '<img src=x onerror=alert(1)>'
    const header = await show(adapterWith({ refused: [name] }))
    expect(header.find('img').exists()).toBe(false)
    expect(message(header).text()).toContain(name)
  })
})

const RECOVERY =
  'Not syncing: this session was opened with the recovery code. Select Enter password to send changes.'
const CHANGED =
  'Not syncing: the password for this unit has changed. Select Enter password and type the new one.'
const CLOCK =
  "This PC's clock is wrong. In Windows Settings, open Time & language, then Date & time, and turn on Set time automatically."

describe('the banners with the reason', () => {
  const banners = (header: Header) => header.findAll('.notice[role="status"]').map((b) => b.text())

  test.each<[Notice, string]>([
    ['recovery_session', RECOVERY],
    ['password_changed', CHANGED],
  ])('%s shows its banner, outside the sticky header', async (notice, text) => {
    unlocked(notice)
    const header = await show(adapterWith({ state: 'notSyncing' }))
    expect(banners(header)).toEqual([text])
    expect(header.find('header .notice').exists()).toBe(false)
  })

  test('there is none without a reason', async () => {
    expect(banners(await show(adapterWith()))).toEqual([])
  })

  test('the clock banner goes when a later status says the clock is right', async () => {
    const adapter = adapterWith({ clockWrong: true })
    const header = await show(adapter)
    expect(banners(header)).toEqual([CLOCK])
    adapter.syncStatus = { ...adapter.syncStatus, clockWrong: false }
    await wait(1000)
    expect(banners(header)).toEqual([])
  })

  test('the password comes before the clock, and both show', async () => {
    unlocked('password_changed')
    const header = await show(adapterWith({ state: 'notSyncing', clockWrong: true }))
    expect(banners(header)).toEqual([CHANGED, CLOCK])
  })

  const help = 'Free some disk space, then close and reopen icmed. If this stays, contact the developer.'

  test.each<[string | null, string]>([
    ['2026-12-27', `Backup failed. Last good backup: Sunday, 27 December 2026. ${help}`],
    [null, `Backup failed. There is no backup on this PC yet. ${help}`],
  ])('a failed backup with the last good one %s, also while offline', async (lastBackup, text) => {
    const header = await show(adapterWith({ state: 'offline', backupFailed: true, lastBackup }))
    expect(banners(header)).toEqual([text])
    expect(header.find('.notice button').exists()).toBe(false)
    expect(header.find('header .notice').exists()).toBe(false)
  })

  test('the backup banner is below the password and clock banners, and goes after a success', async () => {
    unlocked('password_changed')
    const adapter = adapterWith({ state: 'notSyncing', clockWrong: true, backupFailed: true })
    const header = await show(adapter)
    const backup = `Backup failed. There is no backup on this PC yet. ${help}`
    expect(banners(header)).toEqual([CHANGED, CLOCK, backup])
    adapter.syncStatus = { ...adapter.syncStatus, backupFailed: false }
    await wait(1000)
    expect(banners(header)).toEqual([CHANGED, CLOCK])
  })
})

describe('the password without closing the app', () => {
  const dialog = (header: Header) => header.find('[role="dialog"]')
  const field = (header: Header) => header.get<HTMLInputElement>('[role="dialog"] input')
  const inDialog = (header: Header, text: string) =>
    header.findAll('[role="dialog"] button').find((b) => b.text() === text)!
  const escape = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))

  // A click focuses a button in the app window, but not in jsdom.
  async function ask(adapter = adapterWith({ state: 'notSyncing' }), notice: Notice = 'recovery_session') {
    unlocked(notice)
    const header = await show(adapter)
    ;(button(header).element as HTMLElement).focus()
    await press(header)
    return header
  }

  async function submit(header: Header, password: string) {
    await field(header).setValue(password)
    await header.get('[role="dialog"] form').trigger('submit')
    await flushPromises()
  }

  test.each<Notice>(['recovery_session', 'password_changed'])(
    'with %s the button is Enter password, and opens the dialog instead of syncing',
    async (notice) => {
      const adapter = adapterWith({ state: 'notSyncing' })
      const cycle = vi.spyOn(adapter, 'syncNow')
      const header = await ask(adapter, notice)
      expect(button(header).text()).toBe('Enter password')
      expect(button(header).classes()).toContain('secondary')
      expect(dialog(header).exists()).toBe(true)
      expect(header.find('header [role="dialog"]').exists()).toBe(false)
      expect(cycle).not.toHaveBeenCalled()
    },
  )

  test.each<[string[], string]>([
    [['Asha Patel'], 'Not synced: a record for Asha Patel.'],
    [['Asha Patel', 'Mina Shah', 'Ravi Desai'], 'Not synced: records for Asha Patel and 2 more.'],
  ])('with a notice the message about %j does not name Sync Now', async (refused, text) => {
    unlocked('recovery_session')
    const header = await show(adapterWith({ state: 'notSyncing', refused }))
    expect(header.get('.refused').text()).toBe(text)
  })

  test('asks for the password of this unit, with the field focused', async () => {
    const header = await ask()
    expect(dialog(header).get('h2').text()).toBe('Enter the password')
    expect(dialog(header).get('p').text()).toBe('Enter the Vasna password to start syncing.')
    expect(dialog(header).get('label').text()).toBe('Password')
    expect(field(header).element.type).toBe('password')
    expect(document.activeElement).toBe(field(header).element)
    expect(dialog(header).findAll('button').map((b) => b.text())).toEqual(['Show', 'Not now', 'Start syncing'])
    // Submit, so Enter in the field starts syncing.
    expect(inDialog(header, 'Start syncing').attributes('type')).toBe('submit')
    expect(inDialog(header, 'Not now').classes()).toContain('secondary')
    expect(inDialog(header, 'Start syncing').classes()).toContain('primary')
  })

  test('an empty field is asked for, and nothing is called', async () => {
    const adapter = adapterWith({ state: 'notSyncing' })
    const login = vi.spyOn(adapter, 'loginWithPassword')
    const header = await ask(adapter)
    await submit(header, '')
    expect(dialog(header).text()).toContain('Enter the password.')
    expect(document.activeElement).toBe(field(header).element)
    expect(login).not.toHaveBeenCalled()
  })

  test('while checking, all is disabled and Escape does nothing', async () => {
    const adapter = adapterWith({ state: 'notSyncing' })
    const login = vi.spyOn(adapter, 'loginWithPassword').mockReturnValue(new Promise(() => {}))
    const header = await ask(adapter)
    await submit(header, 'preview-only')
    await submit(header, 'preview-only')
    expect(login).toHaveBeenCalledExactlyOnceWith('preview-only')
    expect(field(header).element.disabled).toBe(true)
    expect(inDialog(header, 'Not now').attributes('disabled')).toBeDefined()
    expect(inDialog(header, 'Checking…').attributes('disabled')).toBeDefined()
    escape()
    await flushPromises()
    expect(dialog(header).exists()).toBe(true)
  })

  test.each<[AdapterErrorCode, string]>([
    ['invalid_credentials', 'Wrong password. Try again.'],
    ['wrong_password', 'Wrong password. Try again.'],
    ['wrong_password_offline', 'Wrong password. If it was changed recently, connect to the internet and try again.'],
    [
      'password_changed_offline',
      'This password was changed. Connect to the internet and use the new password, or use the recovery code.',
    ],
    ['server_unreachable', 'Cannot reach the server. Check the internet connection and try again.'],
    ['server_error', 'The server had a problem. Try again in a few minutes.'],
    ['locked_out', 'Too many wrong attempts. Wait 15 minutes, then try again.'],
    ['internal', 'The app had a problem. Close it and open it again.'],
  ])('%s clears and refocuses the field', async (code, text) => {
    const header = await ask(
      new MemoryAdapter({ errors: { loginWithPassword: new AdapterError(code) } }),
    )
    await submit(header, 'typed-secret')
    expect(dialog(header).get('.error').text()).toBe(text)
    expect(field(header).element.value).toBe('')
    expect(field(header).element.disabled).toBe(false)
    expect(document.activeElement).toBe(field(header).element)
    expect(document.body.innerHTML).not.toContain('typed-secret')
  })

  test.each(['Not now', 'Escape'])('%s closes it, with focus on Enter password', async (way) => {
    const header = await ask()
    if (way === 'Escape') escape()
    else await inDialog(header, way).trigger('click')
    await flushPromises()
    expect(dialog(header).exists()).toBe(false)
    expect(button(header).text()).toBe('Enter password')
    expect(document.activeElement).toBe(button(header).element)
  })

  test('the right password starts syncing and leaves the note being written alone', async () => {
    const adapter = new MemoryAdapter({
      setupComplete: true,
      patients: [
        {
          id: 'a',
          clinicId: 'vasna',
          patientCode: 'VAS-0001',
          fullName: 'Asha Patel',
          gender: 'female',
          age: null,
          ageRecordedOn: null,
          phone: null,
          address: null,
          openedDate: '2026-12-28',
          duplicateCode: false,
        },
      ],
    })
    await adapter.loginWithRecoveryCode('ABCD-EFGH-JKMN-PQRS')
    const cycle = vi.spyOn(adapter, 'syncNow')
    const router = createAppRouter()
    const app = mount(App, {
      attachTo: document.body,
      global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
    })
    await flushPromises()
    await router.push({ name: 'patient', params: { id: 'a' } })
    await flushPromises()
    const byText = (text: string) => app.findAll('button').find((b) => b.text() === text)!
    await byText('New visit').trigger('click')
    await flushPromises()
    const box = app.get('[role="textbox"]')
    box.element.innerHTML = 'mild cough'
    await box.trigger('input')

    const enter = byText('Enter password')
    ;(enter.element as HTMLElement).focus()
    await enter.trigger('click')
    await app.get('[role="dialog"] input').setValue('preview-only')
    await app.get('[role="dialog"] form').trigger('submit')
    await flushPromises()

    expect(app.find('[role="dialog"]').exists()).toBe(false)
    expect(app.find('.notice').exists()).toBe(false)
    expect(cycle).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(enter.element)
    expect(enter.text()).toBe('Sync Now')
    expect(router.currentRoute.value.name).toBe('patient')
    expect(app.get('[role="textbox"]').element).toBe(box.element)
    expect(box.element.innerHTML).toBe('mild cough')
  })
})

test('Home, Search, Trash and Settings stand in order, and are disabled while a patient form saves', async () => {
  const header = await show(adapterWith())
  expect(header.findAll('.buttons button').map((b) => b.text())).toEqual(['Home', 'Search', 'Trash', 'Settings'])
  const others = [header.get('.home'), header.get('.trash'), header.get('.settings')]
  for (const other of others) {
    expect(other.classes()).toContain('secondary')
    expect(other.attributes('disabled')).toBeUndefined()
  }
  saving.value = true
  await flushPromises()
  for (const other of others) expect(other.attributes('disabled')).toBe('')
  saving.value = false
})

test('the unit name and the four buttons come first, then the sync group', async () => {
  const header = await show(adapterWith())
  expect([...header.get('header').element.children].map((c) => c.className)).toEqual(['unit', 'buttons', 'sync'])
  expect(header.findAll('header button').map((b) => b.text())).toEqual(['Home', 'Search', 'Trash', 'Settings', 'Sync Now'])
})

test('Home opens Home, and is marked as the current page there', async () => {
  const header = await show(adapterWith())
  const router = header.vm.$router
  await router.push({ name: 'trash' })
  await flushPromises()
  const home = header.get('.home')
  expect(home.attributes('aria-current')).toBeUndefined()
  await home.trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('home')
  expect(home.attributes('aria-current')).toBe('page')
})

test('the measured height goes into --header-height, and the next header takes over', async () => {
  const observers: { resized: () => void; watched?: Element; disconnect: () => void }[] = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      watched?: Element
      disconnect = vi.fn()
      constructor(public resized: () => void) {
        observers.push(this)
      }
      observe(target: Element) {
        this.watched = target
      }
    },
  )
  const height = () => document.documentElement.style.getPropertyValue('--header-height')
  const tall = async (px: number) => {
    const header = await show(adapterWith())
    const observer = observers.at(-1)!
    expect(observer.watched).toBe(header.get('header').element)
    Object.defineProperty(observer.watched, 'offsetHeight', { value: px })
    observer.resized()
    return { header, observer }
  }
  const first = await tall(96)
  expect(height()).toBe('96px')
  await tall(48)
  // The next screen's header mounts first, so leaving clears nothing.
  first.header.unmount()
  expect(first.observer.disconnect).toHaveBeenCalled()
  expect(height()).toBe('48px')
  document.documentElement.style.removeProperty('--header-height')
  vi.unstubAllGlobals()
})
