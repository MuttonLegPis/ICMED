// Runs the Rust setup code against the real Worker on this PC:
//   source scripts/dev-env.sh && node scripts/core-integration.mjs
import { spawn } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildAccountSql } from './account.mjs'
import { runWrangler, startLocalWorker } from './wrangler.mjs'

async function post(url, path, body, token) {
  const res = await fetch(new URL(path, url), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  return res.json()
}

function makeRows() {
  const at = new Date().toISOString()
  const day = at.slice(0, 10)
  const base = () => ({ id: randomUUID(), clinic_id: 'vasna', updated_at: at, deleted_at: null, trash_group_id: null })
  const patient = { ...base(), patient_code: null, full_name: 'Integration Test', phone: null, age: null, age_recorded_on: null, gender: 'female', address: null }
  const file = { ...base(), patient_id: patient.id, opened_date: day }
  const visit = { ...base(), case_file_id: file.id, visit_date: at, complain: null, treatment: null, footnote: null }
  const trashed = { ...base(), deleted_at: at, trash_group_id: randomUUID(), case_file_id: file.id, visit_date: at, complain: '<p>made-up</p>', treatment: '<p>made-up</p>', footnote: '<p>made-up</p>' }
  return [
    { table: 'patients', row: patient },
    { table: 'case_files', row: file },
    { table: 'visits', row: visit },
    { table: 'visits', row: trashed },
  ]
}

const password = randomBytes(24).toString('base64url')
const dir = mkdtempSync(join(tmpdir(), 'icmed-core-'))
let worker
try {
  worker = await startLocalWorker({ persistTo: dir })
  const account = join(dir, 'account.sql')
  writeFileSync(account, buildAccountSql({ unit: 'vasna', password, saltHex: randomBytes(16).toString('hex'), id: randomUUID(), now: new Date().toISOString() }))
  const seeded = runWrangler(['d1', 'execute', 'DB', '--local', '--persist-to', dir, '--file', account, '--yes'], { stdio: 'ignore' })
  if (seeded.status !== 0) throw new Error('seed account: wrangler d1 execute failed')

  const { token } = await post(worker.url, '/auth/login', { username: 'vasna', password })
  const rows = makeRows()
  const { accepted } = await post(worker.url, '/sync/push', { changes: rows }, token)
  if (accepted.length !== rows.length) throw new Error(`push: ${accepted.length} of ${rows.length} rows accepted`)

  // Not spawnSync: the Worker's output pipes must keep draining while cargo runs.
  const test = spawn('cargo', ['test', '-p', 'icmed-core', '--test', 'worker_integration', '--', '--ignored'], {
    stdio: 'inherit',
    env: { ...process.env, ICMED_TEST_URL: worker.url, ICMED_TEST_PASSWORD: password, ICMED_TEST_ROWS: JSON.stringify(rows) },
  })
  const [status] = await once(test, 'exit')
  process.exitCode = status ?? 1
} finally {
  await worker?.stop()
  console.log(`stopped the Worker on ${worker?.url}; removing ${dir}`)
  // Windows can hold the database files for a moment after the processes end.
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => console.error(`left behind: ${dir}`))
}
