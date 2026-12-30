import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { columns, PULL_MAX_ROWS, PUSH_MAX_BYTES, pushSchema, type Table, TABLES } from './schema'

type Row = Record<string, string | number | null>

// The newer edit wins and a tie keeps the server copy, so a repeated push changes nothing.
// A deletion does not follow the stamp: a newer edit by a PC that does not know of a delete would
// bring the row back, and a delete older than that edit would be lost. It changes only by a delete
// the stored row does not know (a new group id), or by a restore of that very delete (its group id).
// Either is taken whatever its stamp, and the newer text stays.
// clinic_id records where the row was created, so an update never sets it.
function upsertSql(table: Table) {
  const names = columns(table)
  const newer = `excluded.updated_at > ${table}.updated_at`
  const moved = `(excluded.deleted_at IS NULL) <> (${table}.deleted_at IS NULL)
    AND (excluded.trash_group_id IS ${table}.trash_group_id) = (excluded.deleted_at IS NULL)`
  const value = (name: string) => {
    if (name === 'updated_at') return `max(excluded.updated_at, ${table}.updated_at)`
    const taken = name === 'deleted_at' || name === 'trash_group_id' ? moved : newer
    return `CASE WHEN ${taken} THEN excluded.${name} ELSE ${table}.${name} END`
  }
  const updates = names.filter((name) => name !== 'id' && name !== 'clinic_id')
  return `INSERT INTO ${table} (${names.join(', ')}, seq)
    VALUES (${names.map(() => '?').join(', ')}, (SELECT value FROM sync_counter WHERE id = 1))
    ON CONFLICT(id) DO UPDATE SET ${updates.map((name) => `${name} = ${value(name)}`).join(', ')}, seq = excluded.seq
    WHERE ${newer} OR (${moved})
    RETURNING id`
}

// Built once: a push is already near the free plan's CPU limit.
const UPSERT = Object.fromEntries(TABLES.map((table) => [table, upsertSql(table)])) as Record<Table, string>

export function pullSql(table: Table) {
  return `SELECT ${columns(table).join(', ')}, seq FROM ${table} WHERE seq > ? ORDER BY seq LIMIT ${PULL_MAX_ROWS}`
}

export const syncRoutes = new Hono<{ Bindings: Env; Variables: { clinicId: string } }>()

syncRoutes.post(
  '/push',
  bodyLimit({ maxSize: PUSH_MAX_BYTES, onError: (c) => c.json({ error: 'too_large' }, 413) }),
  async (c) => {
    const body = pushSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'invalid_request' }, 400)
    const changes: { table: Table; row: Row & { id: string } }[] = body.data.changes
    const db = c.env.DB

    // A new row must belong to the caller's unit. An edit to a row that already exists is allowed and keeps its clinic_id.
    const foreign = changes.filter(({ row }) => row.clinic_id !== c.get('clinicId'))
    if (foreign.length) {
      const found = await db.batch<{ id: string }>(
        TABLES.map((table) =>
          db
            .prepare(`SELECT id FROM ${table} WHERE id IN (SELECT value FROM json_each(?))`)
            .bind(JSON.stringify(foreign.filter((change) => change.table === table).map((change) => change.row.id))),
        ),
      )
      const known = new Set(found.flatMap((result, i) => result.results.map((row) => `${TABLES[i]} ${row.id}`)))
      if (foreign.some(({ table, row }) => !known.has(`${table} ${row.id}`))) return c.json({ error: 'forbidden_clinic' }, 403)
    }

    // One batch is one transaction: a row never gets written without its new seq.
    const statements = changes.flatMap(({ table, row }) => [
      db.prepare('UPDATE sync_counter SET value = value + 1 WHERE id = 1'),
      db.prepare(UPSERT[table]).bind(...columns(table).map((name) => row[name])),
    ])
    let results: D1Result[] = []
    try {
      if (statements.length) results = await db.batch(statements)
    } catch (error) {
      if (error instanceof Error && error.message.includes('constraint failed')) {
        return c.json({ error: 'constraint_violation' }, 409)
      }
      throw error
    }

    // Each row's upsert is the second of its two statements and returns nothing when it lost.
    const won = (i: number) => results[2 * i + 1].results.length > 0
    const accepted = changes.filter((_, i) => won(i)).map(({ table, row }) => ({ table, id: row.id }))
    const lost = changes.filter((_, i) => !won(i))

    const winners = new Map<string, Row>()
    if (lost.length) {
      // The ids go in as one JSON value, which stays within D1's limit on bound parameters.
      const found = await db.batch<Row>(
        TABLES.map((table) =>
          db
            .prepare(`SELECT ${columns(table).join(', ')} FROM ${table} WHERE id IN (SELECT value FROM json_each(?))`)
            .bind(JSON.stringify(lost.filter((change) => change.table === table).map((change) => change.row.id))),
        ),
      )
      found.forEach((result, i) => result.results.forEach((row) => winners.set(`${TABLES[i]} ${row.id}`, row)))
    }

    return c.json({
      accepted,
      rejected: lost.map(({ table, row }) => ({ table, id: row.id, row: winners.get(`${table} ${row.id}`) })),
      server_time: new Date().toISOString(),
    })
  },
)

syncRoutes.get('/pull', async (c) => {
  const since = c.req.query('since') ?? '0'
  // At most 15 digits, so the number is exact.
  if (!/^\d{1,15}$/.test(since)) return c.json({ error: 'invalid_request' }, 400)

  // One batch is one snapshot: reading table by table could step past a row pushed in between.
  const results = await c.env.DB.batch<Row & { seq: number }>(
    TABLES.map((table) => c.env.DB.prepare(pullSql(table)).bind(Number(since))),
  )
  const merged = results
    .flatMap((result, i) => result.results.map(({ seq, ...row }) => ({ table: TABLES[i], seq, row })))
    .sort((a, b) => a.seq - b.seq)
  const changes = merged.slice(0, PULL_MAX_ROWS)

  return c.json({
    changes,
    // The last row sent, never a table maximum, which could be past rows left for the next page.
    cursor: changes.at(-1)?.seq ?? Number(since),
    has_more: merged.length > PULL_MAX_ROWS || results.some((result) => result.results.length === PULL_MAX_ROWS),
    server_time: new Date().toISOString(),
  })
})
