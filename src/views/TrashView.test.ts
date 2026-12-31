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

const asha = {
  id: 'a',
  clinicId: 'vasna' as const,
  patientCode: 'VAS-0012',
  fullName: 'Asha Patel',
  gender: 'female' as const,
  age: null,
  ageRecordedOn: null,
  phone: null,
  address: null,
  openedDate: null,
  duplicateCode: false,
}

function withTrash() {
  return new MemoryAdapter({
    patients: [asha],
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
const status = (app: Page) => app.get('main > p[role="status"]').text()
const notice = (app: Page) => app.find('main .notice')
const names = (app: Page) => app.findAll('tbody button').map((b) => b.attributes('aria-label'))

/** A promise the test answers when it likes. */
function later<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => ([resolve, reject] = [yes, no]))
  return { promise, resolve, reject }
}

/** Records from the other unit were stored: the header reads a higher revision. */
async function arrive(adapter: MemoryAdapter) {
  adapter.syncStatus = { ...adapter.syncStatus, revision: adapter.syncStatus.revision + 1 }
  setStatus(adapter.syncStatus)
  await flushPromises()
}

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
  expect(app.findAll('thead th').map((th) => th.text())).toEqual(['Name', 'Code', 'Deleted', 'Note', 'Actions'])
  expect(rows(app)).toEqual([
    ['Asha PatelVisit of 2 Dec 2026', 'VAS-0012', '30 Dec 2026', 'Complain: Cough', 'Restore'],
    ['Asha PatelVisit of 1 Dec 2026', 'VAS-0012', '29 Dec 2026', 'Complain: Cough', 'Restore'],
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

test('before the answer there is the frame and the spinner, and no table or empty state', async () => {
  const adapter = withTrash()
  const answer = later<[]>()
  vi.spyOn(adapter, 'listTrash').mockReturnValue(answer.promise)
  const { app } = await start(adapter)
  await press(app, 'Trash')
  expect(document.activeElement).toBe(app.get('h1').element)
  expect(app.text()).toContain('Deleted at either unit, newest first.')
  expect(app.get('.loading').attributes('role')).toBe('status')
  expect(app.get('.loading').text()).toBe('Loading Trash')
  expect(app.find('table').exists()).toBe(false)
  expect(app.text()).not.toContain('Trash is empty')

  answer.resolve([])
  await flushPromises()
  expect(app.find('.loading').exists()).toBe(false)
  expect(app.find('table').exists()).toBe(false)
  expect(app.get('h2').text()).toBe('Trash is empty')
  expect(app.text()).toContain('Deleted visits and case files are listed here, and you can restore them.')
})

test('a failed load says so with Try again, and neither a table nor the empty state', async () => {
  const adapter = withTrash()
  vi.spyOn(adapter, 'listTrash').mockRejectedValueOnce(new AdapterError('internal'))
  const { app } = await start(adapter)
  await press(app, 'Trash')
  expect(app.get('main [role="alert"]').text()).toBe('Could not load Trash.')
  expect(app.find('table').exists()).toBe(false)
  expect(app.find('.loading').exists()).toBe(false)
  expect(app.text()).not.toContain('Trash is empty')

  await press(app, 'Try again')
  expect(app.find('main [role="alert"]').exists()).toBe(false)
  expect(rows(app)).toHaveLength(2)
  expect(document.activeElement).toBe(app.get('h1').element)
})

test.each(['resolve', 'reject'] as const)('a list that answers after the page is left does nothing (%s)', async (how) => {
  const adapter = withTrash()
  const answer = later<never[]>()
  const list = vi.spyOn(adapter, 'listTrash').mockReturnValue(answer.promise)
  const warn = vi.spyOn(console, 'warn')
  const { app, router } = await start(adapter)
  await press(app, 'Trash')
  await press(app, 'Back')
  if (how === 'resolve') answer.resolve([])
  else answer.reject(new AdapterError('internal'))
  await flushPromises()
  expect(router.currentRoute.value.name).toBe('home')
  expect(app.text()).not.toContain('Trash is empty')
  expect(app.text()).not.toContain('Could not load Trash.')
  expect(list).toHaveBeenCalledTimes(1)
  expect(warn).not.toHaveBeenCalled()
})

test('a restore that answers after the page is left reads nothing more', async () => {
  const adapter = withTrash()
  const answer = later<void>()
  vi.spyOn(adapter, 'restore').mockReturnValue(answer.promise)
  const list = vi.spyOn(adapter, 'listTrash')
  const { app } = await start(adapter)
  await press(app, 'Trash')
  await press(app, 'Restore')
  await press(app, 'Back')
  answer.resolve()
  await flushPromises()
  expect(list).toHaveBeenCalledTimes(1)
})

test.each([
  [{ complain: '<div>Cough</div><div>at night</div>', treatment: 'Rest<br>well' }, ['Complain: Cough at night', 'Treatment: Rest well']],
  [{ footnote: 'Call back' }, ['No complain or treatment written']],
  [{}, ['No notes written']],
  [null, ['No visits']],
])('a case file row says so and shows its newest visit %j', async (fields, lines) => {
  const newest = { ...visit('new', '2026-12-02T05:00:00.000Z'), complain: '', ...fields }
  const older = { ...visit('old', '2026-12-01T05:00:00.000Z'), complain: 'Older' }
  const adapter = new MemoryAdapter({ patients: [asha], visits: fields ? [older, newest] : [] })
  await adapter.deleteCaseFile('a')
  const { app } = await start(adapter)
  await press(app, 'Trash')
  expect(rows(app)).toHaveLength(1)
  expect(app.get('tbody td .muted').text()).toBe('Case file')
  expect(app.findAll('tbody td:nth-child(4) p').map((p) => p.text())).toEqual(lines)
  expect(names(app)).toEqual(['Restore case file of Asha Patel'])

  await press(app, 'Restore')
  expect(status(app)).toBe('Restored the case file of Asha Patel.')
})

test('hostile markup in a note shows as text', async () => {
  const hostile = '<img src=x onerror="alert(1)"><script>alert(2)</script><b onclick="alert(3)">bold</b>&lt;i&gt;'
  const adapter = new MemoryAdapter({
    patients: [asha],
    visits: [{ ...visit('v', '2026-12-01T05:00:00.000Z'), complain: hostile }],
    trash: { v: { groupId: 'g', deletedAt: '2026-12-30T05:00:00.000Z' } },
  })
  const { app } = await start(adapter)
  await press(app, 'Trash')
  const note = app.get('tbody td:nth-child(4)')
  expect(note.text()).toContain('bold<i>')
  expect(note.find('img, script, b, i').exists()).toBe(false)
  expect(note.html()).not.toContain('onclick=')
})

test('while a restore runs its button says so and every Restore is disabled', async () => {
  const adapter = withTrash()
  const answer = later<void>()
  const restore = vi.spyOn(adapter, 'restore').mockReturnValue(answer.promise)
  const { app } = await start(adapter)
  await press(app, 'Trash')
  await press(app, 'Restore')
  const buttons = app.findAll('tbody button')
  expect(buttons.map((b) => b.text())).toEqual(['Restoring…', 'Restore'])
  expect(buttons.map((b) => b.attributes('disabled'))).toEqual(['', ''])
  expect(restore).toHaveBeenCalledTimes(1)
})

test('restoring the last row moves the focus to the previous one', async () => {
  const { app } = await start()
  await press(app, 'Trash')
  await app.findAll('tbody button')[1].trigger('click')
  await flushPromises()
  expect(document.activeElement).toBe(app.get('tbody button').element)
  expect(names(app)).toEqual(['Restore visit of 2 Dec 2026 for Asha Patel'])
})

test('a visit trashed before its case file comes back to the list with the case file', async () => {
  const adapter = new MemoryAdapter({
    patients: [asha],
    visits: [visit('old', '2026-12-01T05:00:00.000Z'), visit('new', '2026-12-02T05:00:00.000Z')],
    trash: { old: { groupId: 'g1', deletedAt: '2026-12-29T05:00:00.000Z' } },
  })
  await adapter.deleteCaseFile('a')
  const { app } = await start(adapter)
  await press(app, 'Trash')
  expect(names(app)).toEqual(['Restore case file of Asha Patel'])
  await press(app, 'Restore')
  expect(names(app)).toEqual(['Restore visit of 1 Dec 2026 for Asha Patel'])
  expect(document.activeElement).toBe(app.get('tbody button').element)
})

// The list is from before the other unit deleted the case file.
test.each([
  ['', {}],
  [' and renamed the patient', { fullName: 'Asha Shah' }],
])('restoring a visit whose case file went to Trash%s says it stays hidden', async (_, change) => {
  const adapter = withTrash()
  const { app } = await start(adapter)
  await press(app, 'Trash')
  adapter.saved.patients[0] = { ...asha, ...change }
  await adapter.deleteCaseFile('a')
  await press(app, 'Restore')
  expect(status(app)).toBe(
    'Restored the visit of 2 Dec 2026 for Asha Patel, but the case file is still in Trash. ' +
      'Restore the case file to see the visit.',
  )
  expect(names(app)).toEqual([`Restore case file of ${'fullName' in change ? change.fullName : 'Asha Patel'}`])
  // Not restored by itself.
  await expect(adapter.getPatient('a')).rejects.toMatchObject({ code: 'in_trash' })
})

test('a case file in Trash that shares the code of another patient does not count', async () => {
  const twin = { ...asha, id: 'b', fullName: 'Mina Shah' }
  const adapter = new MemoryAdapter({
    patients: [
      { ...asha, duplicateCode: true },
      { ...twin, duplicateCode: true },
    ],
    visits: [visit('new', '2026-12-02T05:00:00.000Z')],
    trash: { new: { groupId: 'g2', deletedAt: '2026-12-30T05:00:00.000Z' } },
  })
  await adapter.deleteCaseFile('b')
  const { app } = await start(adapter)
  await press(app, 'Trash')
  await app.get('[aria-label="Restore visit of 2 Dec 2026 for Asha Patel"]').trigger('click')
  await flushPromises()
  expect(status(app)).toBe('Restored the visit of 2 Dec 2026 for Asha Patel.')
})

test('when the read after a restore fails, the page says so and not that Trash is empty', async () => {
  const adapter = withTrash()
  const { app } = await start(adapter)
  await press(app, 'Trash')
  vi.spyOn(adapter, 'listTrash').mockRejectedValueOnce(new AdapterError('internal'))
  await press(app, 'Restore')
  expect(status(app)).toBe('Restored the visit of 2 Dec 2026 for Asha Patel.')
  expect(app.get('main [role="alert"]').text()).toBe('Could not load Trash.')
  expect(app.find('table').exists()).toBe(false)
  expect(app.text()).not.toContain('Trash is empty')
  expect(document.activeElement).toBe(app.get('h1').element)
})

test('rows from sync show the Refresh notice and nothing else until Refresh', async () => {
  const adapter = withTrash()
  const { app } = await start(adapter)
  await press(app, 'Trash')
  await arrive(adapter)
  expect(notice(app).exists()).toBe(false)

  const before = app.get('table').html()
  adapter.saved.trash.new = { groupId: 'g2', deletedAt: '2026-12-28T05:00:00.000Z' }
  await arrive(adapter)
  expect(notice(app).text()).toContain('Changes from the other unit')
  expect(app.get('table').html()).toBe(before)

  const focus = vi.spyOn(app.get('h1').element as HTMLElement, 'focus')
  const scroll = vi.spyOn(window, 'scrollTo')
  await press(app, 'Refresh')
  expect(names(app)[0]).toBe('Restore visit of 1 Dec 2026 for Asha Patel')
  expect(notice(app).exists()).toBe(false)
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  expect(scroll).not.toHaveBeenCalled()
})

test('a Refresh that fails says so and leaves the list', async () => {
  const adapter = withTrash()
  const { app } = await start(adapter)
  await press(app, 'Trash')
  vi.spyOn(adapter, 'listTrash').mockRejectedValue(new AdapterError('internal'))
  await arrive(adapter)
  expect(notice(app).text()).toContain('Could not refresh. Try again.')
  await press(app, 'Refresh')
  expect(notice(app).text()).toContain('Could not refresh. Try again.')
  expect(rows(app)).toHaveLength(2)
})

test('rows that arrive while the list is first read are offered too', async () => {
  const adapter = withTrash()
  const answer = later<Awaited<ReturnType<MemoryAdapter['listTrash']>>>()
  const stale = await withTrash().listTrash()
  vi.spyOn(adapter, 'listTrash').mockReturnValueOnce(answer.promise)
  const { app } = await start(adapter)
  await press(app, 'Trash')
  delete adapter.saved.trash.new
  await arrive(adapter)
  answer.resolve(stale)
  await flushPromises()
  expect(notice(app).text()).toContain('Changes from the other unit')
})
