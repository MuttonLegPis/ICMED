// Checks push and pull on a running Worker with made-up rows:
//   node scripts/smoke.mjs --local
//   node scripts/smoke.mjs --staging --url https://icmed-api-staging.SUBDOMAIN.workers.dev
// Either form resets the vasna password of that database to a random one, and leaves the rows there.
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { buildAccountSql, startedDirectly } from './account.mjs'
import { runWrangler, startLocalWorker } from './wrangler.mjs'

const ROWS = 1200
const USAGE = 'Usage: node scripts/smoke.mjs --local | --staging --url <staging address>  [--batch <rows per push>]'

// Test rows must never reach the real records, so only these two targets are accepted.
export function checkTarget({ local, staging, url }) {
  if (local === staging) throw new Error(USAGE)
  if (local) {
    if (url !== undefined) throw new Error('--local starts its own Worker and takes no --url.')
    return
  }
  const target = URL.parse(url ?? '')
  const host = target?.hostname ?? ''
  if (target?.protocol !== 'https:' || host.split('.')[0] !== 'icmed-api-staging' || !host.endsWith('.workers.dev')) {
    throw new Error('--staging needs --url https://icmed-api-staging.SUBDOMAIN.workers.dev')
  }
}

async function request(base, step, path, { expect = 200, token, body } = {}) {
  const started = performance.now()
  let status, text
  try {
    const res = await fetch(new URL(path, base), {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
    })
    status = res.status
    text = await res.text()
  } catch (error) {
    throw new Error(`${step}: no answer (${error.cause?.message ?? error.message})`)
  }
  const ms = Math.round(performance.now() - started)
  const cpu = text.includes('1102') && status !== expect ? ' (Error 1102: the Worker ran out of CPU time)' : ''
  if (status !== expect) throw new Error(`${step}: expected ${expect}, got ${status}${cpu}`)
  try {
    return { data: JSON.parse(text), ms }
  } catch {
    throw new Error(`${step}: the answer is not JSON${text.includes('1102') ? ' (Error 1102)' : ''}`)
  }
}

function makeRows() {
  const at = new Date().toISOString()
  const day = at.slice(0, 10)
  const base = () => ({ id: randomUUID(), clinic_id: 'vasna', updated_at: at, deleted_at: null, trash_group_id: null })
  return Array.from({ length: ROWS / 3 }, (_, i) => {
    const patient = { ...base(), patient_code: null, full_name: `Smoke Test ${i + 1}`, phone: null, age: null, age_recorded_on: null, gender: 'female', address: null }
    const file = { ...base(), patient_id: patient.id, opened_date: day }
    const visit = { ...base(), case_file_id: file.id, visit_date: at, complain: `<p>${'made-up '.repeat(150)}</p>`, treatment: `<p>${'made-up '.repeat(150)}</p>`, footnote: null }
    return [
      { table: 'patients', row: patient },
      { table: 'case_files', row: file },
      { table: 'visits', row: visit },
    ]
  }).flat()
}

const key = (table, row) => `${table} ${row.id}`

function seed(password, where, dir) {
  const file = join(dir, 'account.sql')
  writeFileSync(file, buildAccountSql({ unit: 'vasna', password, saltHex: randomBytes(16).toString('hex'), id: randomUUID(), now: new Date().toISOString() }))
  const result = runWrangler(['d1', 'execute', 'DB', ...where, '--file', file, '--yes'], { stdio: 'ignore' })
  if (result.status !== 0) throw new Error('seed account: wrangler d1 execute failed')
  console.log('seed account: ok')
}

async function check(url, password, batch) {
  await request(url, 'pull without a token', '/sync/pull', { expect: 401 })
  console.log('pull without a token: 401')
  await request(url, 'wrong password', '/auth/login', { expect: 401, body: { username: 'vasna', password: `${password}x` } })
  console.log('wrong password: 401')
  const login = await request(url, 'login', '/auth/login', { body: { username: 'vasna', password } })
  const { token } = login.data
  console.log(`login: ok, ${login.ms} ms`)

  const rows = makeRows()
  for (let i = 0; i < rows.length; i += batch) {
    const changes = rows.slice(i, i + batch)
    const step = `push ${i + 1}-${i + changes.length}`
    const { data, ms } = await request(url, step, '/sync/push', { token, body: { changes } })
    if (data.accepted.length !== changes.length) throw new Error(`${step}: ${data.accepted.length} of ${changes.length} rows accepted`)
    console.log(`${step}: ${changes.length} rows, ${ms} ms`)
  }
  console.log(`pushed: ${rows.length} rows`)

  const seen = new Map()
  let cursor = 0
  let more = true
  while (more) {
    const step = `pull since ${cursor}`
    const { data, ms } = await request(url, step, `/sync/pull?since=${cursor}`, { token })
    let last = cursor
    for (const change of data.changes) {
      if (change.seq <= last) throw new Error(`${step}: seq did not rise`)
      last = change.seq
      const id = key(change.table, change.row)
      seen.set(id, (seen.get(id) ?? 0) + 1)
    }
    if (data.cursor !== last || (data.has_more && last === cursor)) throw new Error(`${step}: wrong cursor`)
    console.log(`${step}: ${data.changes.length} rows, ${ms} ms`)
    cursor = data.cursor
    more = data.has_more
  }
  const once = rows.filter((c) => seen.get(key(c.table, c.row)) === 1).length
  console.log(`found once: ${once} of ${rows.length} rows`)
  if (once !== rows.length) throw new Error('pull: some pushed rows are missing or repeated')

  const again = rows.slice(0, batch)
  const { data, ms } = await request(url, 'push again', '/sync/push', { token, body: { changes: again } })
  const winners = new Set(data.rejected.filter((r) => r.row?.id === r.id).map((r) => `${r.table} ${r.id}`))
  if (data.accepted.length || !again.every((c) => winners.has(key(c.table, c.row)))) {
    throw new Error('push again: every row should be rejected with its winning row')
  }
  console.log(`push again: ${again.length} rows rejected with winning rows, ${ms} ms`)
}

async function main() {
  const { values } = parseArgs({
    options: { local: { type: 'boolean', default: false }, staging: { type: 'boolean', default: false }, url: { type: 'string' }, batch: { type: 'string', default: '25' } },
  })
  checkTarget(values)
  const batch = Number(values.batch)
  if (!Number.isInteger(batch) || batch < 1) throw new Error(USAGE)

  const password = randomBytes(24).toString('base64url')
  const dir = mkdtempSync(join(tmpdir(), 'icmed-smoke-'))
  let worker
  try {
    // A state folder of its own, so a local run leaves the development database alone.
    if (values.local) worker = await startLocalWorker({ persistTo: dir })
    const url = worker?.url ?? values.url
    console.log(`target: ${url}`)
    seed(password, values.local ? ['--local', '--persist-to', dir] : ['--env', 'staging', '--remote'], dir)
    await check(url, password, batch)
    console.log('smoke test passed')
  } finally {
    await worker?.stop()
    // Windows can hold the database files for a moment after the processes end.
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => console.error(`left behind: ${dir}`))
  }
}

if (startedDirectly(import.meta)) {
  await main().catch((error) => {
    console.error(`FAILED: ${error.message}`)
    process.exitCode = 1
  })
}
