import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AdapterError, adapterKey } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import App from '../App.vue'
import { createAppRouter } from '../router'
import { useSession } from '../session'
import { useSyncStatus } from '../sync-status'

const { setSession } = useSession()
const { setStatus } = useSyncStatus()
enableAutoUnmount(afterEach)

beforeEach(() => {
  setSession(null)
  setStatus(null)
})
afterEach(() => vi.restoreAllMocks())

const visit = (id: string, visitDate: string) => ({
  id,
  patientId: 'a',
  clinicId: 'vasna' as const,
  visitDate,
  complain: 'Cough',
  treatment: '',
  footnote: '',
})

function withTrash() {
  return new MemoryAdapter({
    patients: [
      {
        id: 'a',
        clinicId: 'vasna',
        patientCode: 'VAS-0012',
        fullName: 'Asha Patel',
        gender: 'female',
        age: null,
        ageRecordedOn: null,
        phone: null,
        address: null,
        openedDate: null,
        duplicateCode: false,
      },
    ],
    visits: [visit('old', '2026-12-01T05:00:00.000Z'), visit('new', '2026-12-02T05:00:00.000Z')],
    trash: {
      old: { groupId: 'g1', deletedAt: '2026-12-29T05:00:00.000Z' },
      new: { groupId: 'g2', deletedAt: '2026-12-30T05:00:00.000Z' },
    },
  })
}

async function start(adapter = withTrash()) {
  vi.spyOn(adapter, 'getSession').mockResolvedValue({ kind: 'unlocked', clinicId: 'vasna', notice: null })
  const router = createAppRouter()
  const app = mount(App, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  await flushPromises()
  return { app, router, adapter }
}

type Page = Awaited<ReturnType<typeof start>>['app']

const button = (app: Page, text: string) => app.findAll('button').find((b) => b.text() === text)!
async function press(app: Page, text: string) {
  await button(app, text).trigger('click')
  await flushPromises()
}
const rows = (app: Page) => app.findAll('tbody tr').map((row) => row.findAll('td').map((cell) => cell.text()))
const status = (app: Page) => app.get('main [role="status"]').text()

test('the Trash button opens the page, marks itself, does nothing there, and Back returns', async () => {
  const { app, router } = await start()
  await press(app, 'Trash')
  expect(router.currentRoute.value.name).toBe('trash')
  const heading = app.get('h1')
  expect(heading.text()).toBe('Trash')
  expect(document.activeElement).toBe(heading.element)
  expect(button(app, 'Trash').attributes('aria-current')).toBe('page')
  expect(app.text()).toContain('Deleted at either unit, newest first.')

  await press(app, 'Trash')
  expect(app.get('h1').element).toBe(heading.element)

  await press(app, 'Back')
  expect(router.currentRoute.value.name).toBe('home')
  expect(button(app, 'Trash').attributes('aria-current')).toBeUndefined()
})

test('a row has the name, the visit date, the code, the day of deletion and Restore, newest first', async () => {
  const { app } = await start()
  await press(app, 'Trash')
  expect(app.findAll('thead th').map((th) => th.text())).toEqual(['Name', 'Code', 'Deleted', 'Actions'])
  expect(rows(app)).toEqual([
    ['Asha PatelVisit of 2 Dec 2026', 'VAS-0012', '30 Dec 2026', 'Restore'],
    ['Asha PatelVisit of 1 Dec 2026', 'VAS-0012', '29 Dec 2026', 'Restore'],
  ])
  expect(app.findAll('tbody button')[0].attributes('aria-label')).toBe('Restore visit of 2 Dec 2026 for Asha Patel')
  expect(status(app)).toBe('')
})

test('Restore takes the row off the list, says so, and moves the focus on', async () => {
  const { app, adapter } = await start()
  await press(app, 'Trash')
  await press(app, 'Restore')
  expect(rows(app)).toHaveLength(1)
  expect(status(app)).toBe('Restored the visit of 2 Dec 2026 for Asha Patel.')
  expect(document.activeElement).toBe(button(app, 'Restore').element)
  expect((await adapter.listVisits('a')).map((v) => v.id)).toEqual(['new'])

  await press(app, 'Restore')
  expect(app.find('table').exists()).toBe(false)
  expect(document.activeElement).toBe(app.get('h1').element)
})

test('a failed restore keeps the row and says so', async () => {
  const adapter = withTrash()
  vi.spyOn(adapter, 'restore').mockRejectedValue(new AdapterError('internal'))
  const { app } = await start(adapter)
  await press(app, 'Trash')
  await press(app, 'Restore')
  expect(rows(app)).toHaveLength(2)
  expect(status(app)).toBe('Could not restore. Try again.')
  expect(document.activeElement).toBe(app.findAll('tbody button')[0].element)
})
