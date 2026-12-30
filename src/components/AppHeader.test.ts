import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { AdapterError, adapterKey, type SyncStatus } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import { useSyncStatus } from '../sync-status'
import AppHeader from './AppHeader.vue'

const { status, setStatus } = useSyncStatus()
enableAutoUnmount(afterEach)

beforeEach(() => {
  setStatus(null)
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
    global: { provide: { [adapterKey as symbol]: adapter } },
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
    // The VisitEditor tests look for this class.
    expect(header.find('.status').exists()).toBe(false)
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
    expect(header.get('header').text()).toBe('Vasna Unit')
    expect(live(header).text()).toBe('')
    expect(header.find('button').exists()).toBe(false)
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
