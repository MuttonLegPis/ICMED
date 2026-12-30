import { env, exports } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { PUSH_MAX_ROWS } from '../src/schema'
import { AT, type Change, caseFile, patient, push, pushBody, resetDb, token, visit } from './helpers'

const LATER = '2026-03-01T10:00:00.001Z'
const EARLIER = '2026-03-01T09:59:59.999Z'

type PushResult = {
  accepted: { table: string; id: string }[]
  rejected: { table: string; id: string; row: Record<string, unknown> }[]
  server_time: string
}

let auth: string

beforeEach(async () => {
  await resetDb()
  auth = await token()
})

async function accepted(changes: Change[], bearer = auth) {
  const res = await push(bearer, changes)
  expect(res.status).toBe(200)
  return res.json<PushResult>()
}

function stored(table: string, id: unknown) {
  return env.DB.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first<Record<string, unknown>>()
}

async function seqs() {
  const { results } = await env.DB.prepare(
    'SELECT seq FROM patients UNION ALL SELECT seq FROM case_files UNION ALL SELECT seq FROM visits',
  ).all<{ seq: number }>()
  return results.map((r) => r.seq)
}

async function counter() {
  return (await env.DB.prepare('SELECT value FROM sync_counter').first<{ value: number }>())!.value
}

describe('POST /sync/push', () => {
  test('one row of each table is accepted with different rising seq values', async () => {
    const changes = [patient(), caseFile(), visit()]
    const body = await accepted(changes)
    expect(body).toEqual({
      accepted: changes.map((c) => ({ table: c.table, id: c.row.id })),
      rejected: [],
      server_time: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
    })
    const rows = await Promise.all(changes.map((c) => stored(c.table, c.row.id)))
    rows.forEach((row, i) => expect(row).toEqual({ ...changes[i].row, seq: i + 1 }))
  })

  test('a newer edit wins and gets a higher seq', async () => {
    const first = visit()
    await accepted([first])
    const newer = visit({ ...first.row, updated_at: LATER, complain: 'new', deleted_at: LATER, trash_group_id: crypto.randomUUID() })
    expect((await accepted([newer])).accepted).toHaveLength(1)
    expect(await stored('visits', first.row.id)).toEqual({ ...newer.row, seq: 2 })
  })

  test.each([
    ['an older', EARLIER],
    ['an equal', AT],
  ])('%s edit is rejected with the stored row and changes nothing', async (_, updated_at) => {
    const first = visit()
    await accepted([first])
    const body = await accepted([visit({ ...first.row, updated_at, complain: 'loser' })])
    expect(body.accepted).toEqual([])
    expect(body.rejected).toEqual([{ table: 'visits', id: first.row.id, row: first.row }])
    expect(await stored('visits', first.row.id)).toEqual({ ...first.row, seq: 1 })
  })

  test('an edit by the other unit keeps the original clinic_id', async () => {
    const first = patient()
    await accepted([first])
    const edit = patient({ ...first.row, clinic_id: 'vadodara', updated_at: LATER, full_name: 'Edited' })
    expect((await accepted([edit], await token('vadodara'))).accepted).toHaveLength(1)
    expect(await stored('patients', first.row.id)).toMatchObject({ clinic_id: 'vasna', full_name: 'Edited' })
  })

  test('a new row naming the other unit is refused and nothing is written', async () => {
    const foreign = patient({ clinic_id: 'vadodara' })
    const res = await push(auth, [patient(), foreign])
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: 'forbidden_clinic' })
    expect(await stored('patients', foreign.row.id)).toBeNull()
    expect(await seqs()).toEqual([])
  })

  test('two pushes sent at once leave no duplicate seq', async () => {
    const batch = () => Array.from({ length: PUSH_MAX_ROWS }, () => visit())
    await Promise.all([accepted(batch()), accepted(batch())])
    const all = await seqs()
    expect(all).toHaveLength(2 * PUSH_MAX_ROWS)
    expect(new Set(all).size).toBe(2 * PUSH_MAX_ROWS)
  })

  test('a full push is accepted, and an empty push is fine', async () => {
    const full = Array.from({ length: PUSH_MAX_ROWS }, () => visit())
    expect((await accepted(full)).accepted).toHaveLength(PUSH_MAX_ROWS)
    expect((await accepted([])).accepted).toEqual([])
  })

  const twice = visit()
  test.each<[string, Change[]]>([
    ['the users table', [{ table: 'users', row: patient().row }]],
    ['an unknown column', [patient({ password_hash: 'x' })]],
    ['a seq column', [patient({ seq: 99 })]],
    ['a missing column', [{ table: 'visits', row: { id: crypto.randomUUID() } }]],
    ['an id that is not a UUID', [patient({ id: '1' })]],
    ['a timestamp without milliseconds', [visit({ updated_at: '2026-03-01T10:00:00Z' })]],
    ['a timestamp with an offset', [visit({ visit_date: '2026-03-01T10:00:00.000+05:30' })]],
    ['a timestamp that is not a real date', [visit({ deleted_at: '2026-02-30T10:00:00.000Z' })]],
    ['a date that is not real', [caseFile({ opened_date: '2026-13-01' })]],
    ['a full_name over 200', [patient({ full_name: 'a'.repeat(201) })]],
    ['an address over 1000', [patient({ address: 'a'.repeat(1001) })]],
    ['a phone over 64', [patient({ phone: '1'.repeat(65) })]],
    ['rich text over 100000', [visit({ treatment: 'a'.repeat(100_001) })]],
    ['the same table and id twice', [twice, twice]],
    ['one row too many', Array.from({ length: PUSH_MAX_ROWS + 1 }, () => visit())],
  ])('%s is a 400 and nothing is written', async (_, bad) => {
    const res = await push(auth, [caseFile(), ...bad].slice(bad.length > PUSH_MAX_ROWS ? 1 : 0))
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'invalid_request' })
    expect(await seqs()).toEqual([])
    expect(await counter()).toBe(0)
  })

  test('a body that is not JSON is a 400', async () => {
    expect((await pushBody(auth, '{')).status).toBe(400)
  })

  test('a body over 1 MiB is a 413', async () => {
    const res = await pushBody(auth, ' '.repeat(1024 * 1024 + 1))
    expect(res.status).toBe(413)
    expect(await res.json()).toEqual({ error: 'too_large' })
  })

  test('a second case file for one patient is a 409 and the whole batch is rolled back', async () => {
    const owner = patient()
    const file = caseFile({ patient_id: owner.row.id })
    await accepted([owner, file])

    const res = await push(auth, [visit(), caseFile({ patient_id: owner.row.id })])
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: 'constraint_violation' })
    expect(await seqs()).toHaveLength(2)
    expect(await counter()).toBe(2)

    // Sending the same rows again is a plain rejection, not a constraint failure.
    expect((await accepted([owner, file])).rejected.map((r) => r.row)).toEqual([owner.row, file.row])
  })

  test('a push without a token is a 401', async () => {
    const res = await exports.default.fetch('https://example.com/sync/push', {
      method: 'POST',
      body: JSON.stringify({ changes: [visit()] }),
    })
    expect(res.status).toBe(401)
    expect(await seqs()).toEqual([])
  })
})
