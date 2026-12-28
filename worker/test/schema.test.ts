import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { resetDb, seedUser } from './helpers'

const RECORD_TABLES = ['patients', 'case_files', 'visits']
const TABLES = [...RECORD_TABLES, 'users', 'sync_counter']
const NOW = '2026-01-01T00:00:00.000Z'

async function rows<T = Record<string, unknown>>(sql: string) {
  return (await env.DB.prepare(sql).all<T>()).results
}

function insert(table: string, values: Record<string, string | number>) {
  const row = { id: crypto.randomUUID(), clinic_id: 'vasna', updated_at: NOW, seq: 1, ...values }
  const columns = Object.keys(row)
  return env.DB.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`)
    .bind(...Object.values(row))
    .run()
}

beforeEach(resetDb)

describe('schema', () => {
  test('all five tables exist and the counter starts at zero', async () => {
    const names = (await rows<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")).map((r) => r.name)
    expect(names).toEqual(expect.arrayContaining(TABLES))
    expect(await rows('SELECT id, value FROM sync_counter')).toEqual([{ id: 1, value: 0 }])
    await expect(env.DB.prepare('INSERT INTO sync_counter (id, value) VALUES (2, 0)').run()).rejects.toThrow()
  })

  test.each(RECORD_TABLES)('%s has indexes led by seq and by updated_at', async (table) => {
    const leading = []
    for (const { name } of await rows<{ name: string }>(`PRAGMA index_list(${table})`)) {
      const columns = await rows<{ seqno: number; name: string }>(`PRAGMA index_info(${name})`)
      leading.push(columns.find((c) => c.seqno === 0)?.name)
    }
    expect(leading).toEqual(expect.arrayContaining(['seq', 'updated_at']))
  })

  test.each(TABLES)('%s has no foreign key and no dropped column', async (table) => {
    const [definition] = await rows<{ sql: string }>(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = '${table}'`)
    expect(definition.sql).not.toMatch(/\breferences\b|\bforeign\s+key\b/i)
    const columns = (await rows<{ name: string }>(`PRAGMA table_info(${table})`)).map((c) => c.name)
    expect(columns.length).toBeGreaterThan(0)
    for (const dropped of ['blood_group', 'allergies', 'server_updated_at']) expect(columns).not.toContain(dropped)
  })

  test('two patients can share a code, and a visit can arrive before its case file', async () => {
    const patient = { patient_code: 'VS-0001', full_name: 'A', gender: 'female' }
    await insert('patients', patient)
    await insert('patients', patient)
    await insert('visits', { case_file_id: crypto.randomUUID(), visit_date: '2026-01-01' })
    expect(await rows('SELECT id FROM patients')).toHaveLength(2)
  })

  test.each([
    ['patients', { full_name: 'A', gender: 'male' }],
    ['case_files', { patient_id: 'p1' }],
    ['visits', { case_file_id: 'c1', visit_date: '2026-01-01' }],
  ] as const)('%s rejects another clinic', async (table, values) => {
    await expect(insert(table, { ...values, clinic_id: 'surat' })).rejects.toThrow(/CHECK/)
    await insert(table, { ...values, clinic_id: 'vadodara' })
  })

  test('users rejects another clinic and a repeated username', async () => {
    await expect(seedUser({ clinic_id: 'surat' })).rejects.toThrow(/CHECK/)
    await seedUser()
    await expect(seedUser()).rejects.toThrow(/UNIQUE/)
  })
})
