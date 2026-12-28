import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { PUSH_MAX_ROWS } from '../src/schema'
import { pullSql } from '../src/sync'
import { type Change, caseFile, patient, pull, push, resetDb, token, visit } from './helpers'

type Page = {
  changes: { table: string; seq: number; row: Record<string, unknown> }[]
  cursor: number
  has_more: boolean
  server_time: string
}

let auth: string

beforeEach(async () => {
  await resetDb()
  auth = await token()
})

async function pushAll(changes: Change[]) {
  for (let i = 0; i < changes.length; i += PUSH_MAX_ROWS) {
    const res = await push(auth, changes.slice(i, i + PUSH_MAX_ROWS))
    expect(res.status).toBe(200)
    expect((await res.json<{ rejected: unknown[] }>()).rejected).toEqual([])
  }
}

async function page(since?: number) {
  const res = await pull(auth, since)
  expect(res.status).toBe(200)
  return res.json<Page>()
}

async function pullAll(since = 0) {
  const pages: Page[] = []
  for (;;) {
    pages.push(await page(since))
    const last = pages.at(-1)!
    since = last.cursor
    if (!last.has_more) return pages
    expect(pages.length).toBeLessThan(20)
  }
}

const key = (c: { table: string; row: Record<string, unknown> }) => `${c.table} ${c.row.id}`
const keys = (pages: Page[]) => pages.flatMap((p) => p.changes.map(key))

function expectRisingSeq(pages: Page[]) {
  const seqs = pages.flatMap((p) => p.changes.map((c) => c.seq))
  seqs.forEach((seq, i) => expect(seq).toBeGreaterThan(seqs[i - 1] ?? 0))
}

const visits = (count: number) => Array.from({ length: count }, () => visit())

describe('GET /sync/pull', () => {
  test('1,200 rows with one updated_at come back exactly once each', async () => {
    const changes = Array.from({ length: 400 }, () => {
      const owner = patient()
      const file = caseFile({ patient_id: owner.row.id })
      return [owner, file, visit({ case_file_id: file.row.id })]
    }).flat()
    await pushAll(changes)

    const pages = await pullAll()
    for (const p of pages) expect(p.changes.length).toBeLessThanOrEqual(100)
    expect(pages.map((p) => p.changes.length)).toEqual(Array(12).fill(100))
    expectRisingSeq(pages)
    expect(keys(pages).sort()).toEqual(changes.map(key).sort())
    // The row is exactly what was pushed, with no seq or sync_status inside it.
    expect(pages[0].changes[0]).toEqual({ table: 'patients', seq: 1, row: changes[0].row })
  })

  test.each([100, 101])('%i rows end with has_more false and nothing missing', async (count) => {
    const changes = visits(count)
    await pushAll(changes)
    const pages = await pullAll()
    expect(pages.at(-1)!.has_more).toBe(false)
    expect(keys(pages).sort()).toEqual(changes.map(key).sort())
  })

  test('a push between two page requests still gives a complete result', async () => {
    const before = visits(700)
    await pushAll(before)
    const first = await page()
    expect(first.has_more).toBe(true)

    const during = visits(100)
    const edited = visit({ ...before[0].row, updated_at: '2026-03-02T10:00:00.000Z', complain: 'edited' })
    await pushAll([...during, edited])

    const pages = [first, ...(await pullAll(first.cursor))]
    expectRisingSeq(pages)
    expect(new Set(keys(pages))).toEqual(new Set([...before, ...during].map(key)))
    const latest = new Map(pages.flatMap((p) => p.changes).map((c) => [key(c), c.row]))
    expect(latest.get(key(edited))).toEqual(edited.row)
  })

  test('a patient edited after its visits arrives after them', async () => {
    const owner = patient()
    const file = caseFile({ patient_id: owner.row.id })
    const note = visit({ case_file_id: file.row.id })
    await pushAll([owner, file, note])
    await pushAll([patient({ ...owner.row, updated_at: '2026-03-02T10:00:00.000Z' })])

    expect(keys(await pullAll())).toEqual([file, note, owner].map(key))
  })

  test('nothing new is an empty page that keeps the cursor', async () => {
    expect(await page()).toEqual({ changes: [], cursor: 0, has_more: false, server_time: expect.any(String) })
    await pushAll([visit()])
    expect(await page(1)).toMatchObject({ changes: [], cursor: 1, has_more: false })
    expect(await page(99)).toMatchObject({ changes: [], cursor: 99, has_more: false })
  })

  test.each(['-1', '1.5', 'abc', '', '1e3', '9'.repeat(20)])('since=%s is a 400', async (since) => {
    const res = await pull(auth, since)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'invalid_request' })
  })

  test('trashed rows are included', async () => {
    const gone = visit({ deleted_at: '2026-03-02T10:00:00.000Z', trash_group_id: crypto.randomUUID() })
    await pushAll([gone])
    expect((await page()).changes).toEqual([{ table: 'visits', seq: 1, row: gone.row }])
  })

  test.each(['patients', 'case_files', 'visits'] as const)('the %s pull query searches the seq index', async (table) => {
    const { results } = await env.DB.prepare(`EXPLAIN QUERY PLAN ${pullSql(table)}`).bind(0).all<{ detail: string }>()
    expect(results.map((r) => r.detail)).toEqual([`SEARCH ${table} USING INDEX ${table}_seq (seq>?)`])
  })
})
