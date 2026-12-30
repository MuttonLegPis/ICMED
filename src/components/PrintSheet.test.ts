// The printed page and its questions (screen 6 of the UI-SPEC), through the case file.
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { RouterView } from 'vue-router'
import { AdapterError, adapterKey, type ClinicHeader, type Patient } from '../adapters/DataAdapter'
import { MemoryAdapter, type MemoryData, type MemoryOptions } from '../adapters/memory'
import { createAppRouter } from '../router'
import { useSession } from '../session'
import { useSyncStatus } from '../sync-status'
import { question } from './PrintSheet.vue'

const { setSession } = useSession()
const { setStatus } = useSyncStatus()
const mounted: { unmount(): void }[] = []

/** What the sheet held at each call of window.print(). */
let pages: { parts: string[]; text: string; html: string }[] = []
const sheets = () => document.querySelectorAll('.print-sheet')

beforeEach(() => {
  setSession({ kind: 'unlocked', clinicId: 'vasna', notice: null })
  setStatus(null)
  question.asked = false
  pages = []
  vi.spyOn(window, 'print').mockImplementation(() => {
    expect(sheets()).toHaveLength(1)
    const sheet = sheets()[0]
    expect(sheet.parentElement).toBe(document.body)
    const parts = [...sheet.querySelectorAll('.clinic, .address, .phone, .patient, .date, .rich-text')]
    pages.push({ parts: parts.map((e) => e.textContent!), text: sheet.textContent!, html: sheet.innerHTML })
  })
})
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
})

const patient: Patient = {
  id: 'a',
  clinicId: 'vasna',
  patientCode: 'VAS-0012',
  fullName: 'Asha Patel',
  gender: 'female',
  age: 52,
  ageRecordedOn: '2026-01-01',
  phone: '9876543210',
  address: '12 Station Road',
  openedDate: '2026-01-01',
  duplicateCode: false,
}
const HEADER: ClinicHeader = { name: 'Sample Clinic', address: '1 Road\nVadodara', phone: '0265 12345' }

type Stored = MemoryData['visits'][number]
const visit = (id: string, day: string, fields: Partial<Stored> = {}): Stored => ({
  id,
  patientId: 'a',
  clinicId: 'vasna',
  visitDate: `${day}T05:00:00.000Z`,
  complain: '',
  treatment: '',
  footnote: '',
  ...fields,
})
const NEWEST = visit('new', '2026-03-03', {
  complain: 'secret complain',
  treatment: '<b>Rest</b><ul><li>warm water</li></ul>',
  footnote: 'secret footnote',
})
const MIDDLE = visit('mid', '2026-02-02', { complain: 'no treatment here', treatment: '<div><br></div>' })
const OLDEST = visit('old', '2026-01-01', { clinicId: 'vadodara', treatment: 'Steam twice' })
const NEW_DATE = 'Tuesday, 3 March 2026'
const OLD_DATE = 'Thursday, 1 January 2026'

async function open(options: MemoryOptions = {}) {
  const adapter = new MemoryAdapter({
    patients: [{ ...patient }],
    visits: [NEWEST, MIDDLE, OLDEST].map((v) => ({ ...v })),
    header: { ...HEADER },
    ...options,
  })
  const router = createAppRouter()
  await router.push({ name: 'patient', params: { id: 'a' } })
  const view = mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [router], provide: { [adapterKey as symbol]: adapter } },
  })
  mounted.push(view)
  await flushPromises()

  const button = (label: string) => view.findAll('button').find((b) => b.text() === label)!
  const click = async (label: string) => {
    await button(label).trigger('click')
    await flushPromises()
  }
  const boxes = () => view.findAll('[role="textbox"]').map((b) => b.element as HTMLElement)
  const write = async (at: number, html: string) => {
    const box = boxes()[at]
    box.focus()
    box.innerHTML = html
    box.dispatchEvent(new Event('input'))
    await flushPromises()
  }
  const dialog = () => view.find('[role="dialog"]')
  const title = () => (dialog().exists() ? dialog().get('h2').text() : undefined)
  const escape = async () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    await flushPromises()
  }
  return { adapter, view, router, button, click, boxes, write, dialog, title, escape }
}

const focused = () => document.activeElement
/** The "Print" of one read card. */
const printOf = async (page: Awaited<ReturnType<typeof open>>, date: string) => {
  await page.view.get(`[aria-label="Print visit of ${date}"]`).trigger('click')
  await flushPromises()
}
const expand = async (page: Awaited<ReturnType<typeof open>>) => {
  for (const header of page.view.findAll('button[aria-expanded="false"]')) await header.trigger('click')
}

describe('what is on the page', () => {
  test('one visit: clinic header, patient name, date and Treatment, and nothing else', async () => {
    const page = await open()
    await printOf(page, NEW_DATE)
    expect(pages).toHaveLength(1)
    expect(pages[0].parts).toEqual([
      'Sample Clinic',
      '1 Road\nVadodara',
      '0265 12345',
      'Asha Patel',
      NEW_DATE,
      'Restwarm water',
    ])
    expect(pages[0].text.replace(/\s/g, '')).toBe(pages[0].parts.join('').replace(/\s/g, ''))
    expect(pages[0].html).toContain('<b>Rest</b><ul><li>warm water</li></ul>')
    expect(page.dialog().exists()).toBe(false)
  })

  test('the whole file: the name once, then from the oldest, without visits that have no Treatment', async () => {
    setSession({ kind: 'unlocked', clinicId: 'vadodara', notice: null })
    const page = await open({ header: { name: '', address: '', phone: '1' } })
    await page.click('Print case file')
    expect(pages[0].parts).toEqual([
      'Vadodara Unit',
      '1',
      'Asha Patel',
      OLD_DATE,
      'Steam twice',
      NEW_DATE,
      'Restwarm water',
    ])
    expect(pages[0].text).not.toMatch(/secret|no treatment|VAS-0012|52|Vasna|icmed|Treatment/)
  })

  test('markup is text in the name and the address, and cleaned in the Treatment', async () => {
    const page = await open({
      patients: [{ ...patient, fullName: '<img src=x onerror=alert(1)> આશા 🙂' }],
      header: { name: '<b>Clinic</b>', address: '</style><script>x()</script>', phone: '' },
      visits: [visit('v', '2026-03-03', { treatment: '<img src=x onerror=alert(1)><b onclick="x()">આરામ 🙂</b>' })],
    })
    await page.click('Print case file')
    expect(pages[0].parts).toEqual([
      '<b>Clinic</b>',
      '</style><script>x()</script>',
      '<img src=x onerror=alert(1)> આશા 🙂',
      NEW_DATE,
      'આરામ 🙂',
    ])
    expect(sheets()[0].querySelector('img, script, [onclick], .phone')).toBeNull()
    expect(sheets()[0].querySelector('.clinic b')).toBeNull()
  })

  test('the header is read at each print, the next page replaces the last, and leaving removes it', async () => {
    const page = await open()
    await page.click('Print case file')
    await page.adapter.saveClinicHeader({ name: 'Other', address: '', phone: '' })
    await printOf(page, NEW_DATE)
    expect(pages[1].parts).toEqual(['Other', 'Asha Patel', NEW_DATE, 'Restwarm water'])
    expect(sheets()).toHaveLength(1)
    await page.router.push({ name: 'home' })
    await flushPromises()
    expect(sheets()).toHaveLength(0)
  })

  test('the context menu, which can print, finds no earlier page', async () => {
    const page = await open()
    await page.click('Print case file')
    document.body.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
    await flushPromises()
    expect(sheets()).toHaveLength(0)
    await page.click('Print case file')
    expect(pages).toHaveLength(2)
  })
})

describe('printing from the writing card', () => {
  test('what was typed a moment ago is stored and printed; card, focus and caret stay', async () => {
    const page = await open({ visits: [] })
    const save = vi.spyOn(page.adapter, 'saveVisit')
    await page.click('New visit')
    await page.write(1, 'Gargle')
    const box = page.boxes()[1]
    getSelection()!.collapse(box.firstChild, 3)
    await page.click('Print')
    expect(save.mock.calls.map(([v]) => v.treatment)).toEqual(['Gargle'])
    expect(pages[0].parts.at(-1)).toBe('Gargle')
    expect(page.boxes()[1]).toBe(box)
    expect(focused()).toBe(box)
    expect([getSelection()!.anchorNode, getSelection()!.anchorOffset]).toEqual([box.firstChild, 3])
  })

  test('Print case file prints it too, at its place by date', async () => {
    const page = await open()
    await page.click('New visit')
    await page.write(1, 'Gargle')
    await page.click('Print case file')
    expect(pages[0].parts.filter((p) => ['Steam twice', 'Restwarm water', 'Gargle'].includes(p))).toEqual([
      'Steam twice',
      'Restwarm water',
      'Gargle',
    ])
    expect(page.boxes()).toHaveLength(3)
  })

  test('a failed save prints nothing, and the card says why', async () => {
    const page = await open({ errors: { saveVisit: new AdapterError('internal') } })
    await page.click('New visit')
    await page.write(1, 'Gargle')
    await page.click('Print')
    await page.click('Print case file')
    expect(pages).toEqual([])
    expect(page.view.get('[role="alert"]').text()).toContain('The visit was not saved.')
    expect(page.dialog().exists()).toBe(false)
  })

  test('a bad visit date prints nothing and takes the focus', async () => {
    const page = await open()
    await page.click('New visit')
    await page.write(1, 'Gargle')
    const date = page.view.get('input[type="date"]')
    await date.setValue('2999-01-01')
    await page.click('Print')
    expect(pages).toEqual([])
    expect(focused()).toBe(date.element)
  })
})

describe('the page is brought up to date first', () => {
  test('a visit deleted elsewhere is not printed, and New visit has the focus', async () => {
    const page = await open()
    await page.adapter.deleteVisit('new')
    await printOf(page, NEW_DATE)
    expect(pages).toEqual([])
    expect(page.dialog().exists()).toBe(false)
    expect(focused()).toBe(page.button('New visit').element)
  })

  test('the whole file is printed as it is stored now', async () => {
    const page = await open()
    await page.adapter.deleteVisit('new')
    await page.click('Print case file')
    expect(pages[0].parts).not.toContain('Restwarm water')
    expect(pages[0].parts).toContain('Steam twice')
  })

  test('the written visit, deleted elsewhere, is not printed, also not with the whole file', async () => {
    const page = await open()
    await page.click('New visit')
    await page.write(1, 'Gargle')
    await page.click('Print')
    const id = page.adapter.saved.visits.find((v) => v.treatment === 'Gargle')!.id
    await page.adapter.deleteVisit(id)
    await page.click('Print')
    expect(pages).toHaveLength(1)
    expect(page.button('Print').attributes('disabled')).toBeDefined()
    await page.click('Print case file')
    expect(pages[1].parts).not.toContain('Gargle')
    expect(page.boxes()).toHaveLength(3)
  })

  test('a visit deleted while written, then restored after Done, is printed', async () => {
    const page = await open()
    await page.click('New visit')
    await page.write(1, 'Gargle')
    await page.click('Print')
    const id = page.adapter.saved.visits.find((v) => v.treatment === 'Gargle')!.id
    await page.adapter.deleteVisit(id)
    await page.click('Print')
    await page.click('Done')
    await page.adapter.restore(page.adapter.saved.trash[id].groupId)
    await page.click('Print case file')
    expect(pages.at(-1)!.parts).toContain('Gargle')
  })

  test('a case file now in Trash gives its notice and no page', async () => {
    const page = await open()
    await page.adapter.deleteCaseFile('a')
    await page.click('Print case file')
    expect(pages).toEqual([])
    expect(page.dialog().exists()).toBe(false)
    expect(page.view.text()).toContain('Moved to Trash at the other unit')
  })

  test.each<['listVisits' | 'getClinicHeader']>([['listVisits'], ['getClinicHeader']])(
    'a failed %s gives "Could not print"',
    async (method) => {
      const page = await open()
      vi.spyOn(page.adapter, method).mockRejectedValue(new AdapterError('internal'))
      await page.click('Print case file')
      expect(pages).toEqual([])
      expect(page.title()).toBe('Could not print')
      expect(page.dialog().get('p').text()).toBe('Could not print. Try again.')
      expect(focused()).toBe(page.button('Close').element)
      await page.escape()
      expect(page.dialog().exists()).toBe(false)
    },
  )
})

describe('nothing to print', () => {
  test.each([
    ['one visit', 'Print', 'This visit has no Treatment.'],
    ['the whole file', 'Print case file', 'No visit in this case file has Treatment.'],
  ])('%s', async (_, label, body) => {
    const page = await open({ visits: [] })
    await page.click('New visit')
    await page.click(label)
    expect(pages).toEqual([])
    expect(page.title()).toBe('Nothing to print')
    expect(page.dialog().get('p').text()).toBe(body)
    expect(focused()).toBe(page.button('Close').element)
    await page.click('Close')
    expect(page.dialog().exists()).toBe(false)
  })
})

describe('no clinic header yet', () => {
  const none = { header: { name: '', address: '', phone: '' } }

  test('asks with Open Settings in focus; "Don\'t print" counts as asked', async () => {
    const page = await open(none)
    await page.click('Print case file')
    expect(pages).toEqual([])
    expect(page.title()).toBe('No clinic header yet')
    expect(page.dialog().get('p').text()).toBe(
      'The page will show only "Vasna Unit" at the top. Add the clinic name, address and phone in Settings, or print now.',
    )
    expect(page.dialog().findAll('button').map((b) => [b.text(), b.classes()[0]])).toEqual([
      ['Open Settings', 'primary'],
      ['Print with unit name', 'secondary'],
      ["Don't print", 'link'],
    ])
    expect(focused()).toBe(page.button('Open Settings').element)
    await page.click("Don't print")
    expect(pages).toEqual([])
    await page.click('Print case file')
    expect(page.dialog().exists()).toBe(false)
    expect(pages[0].parts.slice(0, 2)).toEqual(['Vasna Unit', 'Asha Patel'])
  })

  test('Escape is "Don\'t print", also in the next case file of this run', async () => {
    const first = await open(none)
    await first.click('Print case file')
    await first.escape()
    expect(pages).toEqual([])
    mounted.pop()!.unmount()
    const next = await open(none)
    await next.click('Print case file')
    expect(next.dialog().exists()).toBe(false)
    expect(pages).toHaveLength(1)
  })

  test('"Print with unit name" prints', async () => {
    const page = await open(none)
    await printOf(page, NEW_DATE)
    await page.click('Print with unit name')
    expect(page.dialog().exists()).toBe(false)
    expect(pages[0].parts).toEqual(['Vasna Unit', 'Asha Patel', NEW_DATE, 'Restwarm water'])
  })

  test('"Open Settings" goes there without printing, and Back returns', async () => {
    const page = await open(none)
    await page.click('Print case file')
    await page.click('Open Settings')
    expect(page.router.currentRoute.value.name).toBe('settings')
    expect(pages).toEqual([])
    page.router.back()
    await vi.waitFor(() => expect(page.router.currentRoute.value.name).toBe('patient'))
  })

  test.each(['name', 'address', 'phone'] as const)('with only the %s filled it never asks', async (field) => {
    const page = await open({ header: { ...none.header, [field]: 'x' } })
    await page.click('Print case file')
    expect(page.dialog().exists()).toBe(false)
    expect(pages).toHaveLength(1)
  })
})

describe('after a dialog opened from a note box the caret is where it was', () => {
  async function writing(options: MemoryOptions) {
    const page = await open({ visits: [], ...options })
    await page.click('New visit')
    await page.write(0, 'mild cough')
    const box = page.boxes()[0]
    getSelection()!.collapse(box.firstChild, 4)
    const back = () => {
      expect(page.dialog().exists()).toBe(false)
      expect(focused()).toBe(box)
      expect([getSelection()!.anchorNode, getSelection()!.anchorOffset]).toEqual([box.firstChild, 4])
    }
    return { page, back }
  }

  test('Nothing to print', async () => {
    const { page, back } = await writing({})
    await page.click('Print')
    await page.click('Close')
    back()
  })

  test('Could not print', async () => {
    const { page, back } = await writing({ errors: { getClinicHeader: new AdapterError('internal') } })
    await page.write(1, 'Rest')
    page.boxes()[0].focus()
    getSelection()!.collapse(page.boxes()[0].firstChild, 4)
    await page.click('Print')
    await page.escape()
    back()
  })

  test.each(["Don't print", 'Print with unit name'])('the header question, %s', async (answer) => {
    const { page, back } = await writing({ header: { name: '', address: '', phone: '' } })
    await page.write(1, 'Rest')
    page.boxes()[0].focus()
    getSelection()!.collapse(page.boxes()[0].firstChild, 4)
    await page.click('Print')
    await page.click(answer)
    back()
    expect(pages).toHaveLength(answer === "Don't print" ? 0 : 1)
  })
})

test('a second press while one print is under way does nothing', async () => {
  const page = await open()
  let answer!: (header: ClinicHeader) => void
  const read = vi.spyOn(page.adapter, 'getClinicHeader').mockReturnValue(new Promise((resolve) => (answer = resolve)))
  await page.click('Print case file')
  await page.click('Print case file')
  await printOf(page, NEW_DATE)
  answer(HEADER)
  await flushPromises()
  expect(read).toHaveBeenCalledOnce()
  expect(pages).toHaveLength(1)
})

test('a case file left while the header is read prints nothing', async () => {
  const page = await open()
  let answer!: (header: ClinicHeader) => void
  vi.spyOn(page.adapter, 'getClinicHeader').mockReturnValue(new Promise((resolve) => (answer = resolve)))
  await page.click('Print case file')
  await page.router.push({ name: 'home' })
  await flushPromises()
  answer(HEADER)
  await flushPromises()
  expect(pages).toEqual([])
  expect(sheets()).toHaveLength(0)
})

describe('the buttons', () => {
  const prints = (page: Awaited<ReturnType<typeof open>>) =>
    page.view.findAll('button').filter((b) => b.text().startsWith('Print'))
  const names = (page: Awaited<ReturnType<typeof open>>) =>
    prints(page).map((b) => b.attributes('aria-label') ?? b.text())

  test('"Print" on an open card only with Treatment, "Print case file" with a visit', async () => {
    const page = await open()
    await expand(page)
    expect(names(page)).toEqual([
      'Print case file',
      `Print visit of ${NEW_DATE}`,
      `Print visit of ${OLD_DATE}`,
    ])
    expect(prints(page).every((b) => b.classes().includes('secondary'))).toBe(true)
  })

  test('none with no visit, and in the writing card it is always there', async () => {
    const page = await open({ visits: [] })
    expect(names(page)).toEqual([])
    await page.click('New visit')
    expect(prints(page).map((b) => b.text())).toEqual(['Print case file', 'Print'])
  })

  test('a press keeps the caret in the note box', async () => {
    const page = await open()
    await page.click('New visit')
    for (const button of prints(page)) {
      const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      button.element.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    }
  })

  test('all disabled on a case file in Trash', async () => {
    const page = await open()
    await page.click('New visit')
    await expand(page)
    await page.adapter.deleteCaseFile('a')
    setStatus({ ...page.adapter.syncStatus, revision: 1 })
    await flushPromises()
    expect(prints(page).length).toBeGreaterThan(2)
    expect(prints(page).every((b) => b.attributes('disabled') !== undefined)).toBe(true)
  })
})
