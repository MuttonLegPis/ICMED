import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const fileOf = (name) => fileURLToPath(new URL(name, import.meta.url))
const script = fileOf('./clinic-day.mjs')
const schema = readFileSync(fileOf('../crates/core/migrations/0001_initial.sql'), 'utf8')
const dir = mkdtempSync(join(tmpdir(), 'icmed-clinic-day-'))
after(() => rmSync(dir, { recursive: true, force: true }))

const DAY = '2026-01-15'
const sent = { updated_at: `${DAY}T04:00:00.000Z`, deleted_at: null, sync_status: 'synced' }
const visit = (id, clinic_id, visit_date, more) => ({
  id,
  clinic_id,
  visit_date,
  case_file_id: 'secret-file',
  complain: 'secret complaint',
  ...sent,
  ...more,
})
// Invented records. "secret" is in every id and text, so that none of them can be printed unseen.
const records = () => ({
  patients: [
    { id: 'secret-patient', clinic_id: 'vasna', full_name: 'Secret Name', patient_code: 'VAS-9999', gender: 'female', ...sent },
  ],
  case_files: [{ id: 'secret-file', clinic_id: 'vasna', patient_id: 'secret-patient', ...sent }],
  visits: [
    visit('secret-1', 'vasna', `${DAY}T04:00:00.000Z`),
    visit('secret-2', 'vasna', `${DAY}T05:00:00.000Z`, { deleted_at: `${DAY}T06:00:00.000Z` }),
    // 23:59 in India.
    visit('secret-3', 'vadodara', `${DAY}T18:29:00.000Z`),
  ],
})

let made = 0
function backup(change = () => {}, unit = 'vasna') {
  const rows = records()
  change(rows)
  const path = join(dir, `${++made}.db`)
  const db = new DatabaseSync(path)
  db.exec(schema)
  db.prepare(`INSERT INTO app_meta (key, value) VALUES ('clinic_id', ?)`).run(unit)
  for (const [table, list] of Object.entries(rows)) {
    for (const row of list) {
      const names = Object.keys(row)
      db.prepare(`INSERT INTO ${table} (${names}) VALUES (${names.map(() => '?')})`).run(...Object.values(row))
    }
  }
  db.close()
  return path
}

function compare(change, other = change, unit = 'vadodara') {
  const paths = [backup(change), backup(other, unit)]
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...paths, DAY], {
    encoding: 'utf8',
  })
  assert.doesNotMatch(stdout + stderr, /secret|VAS-/i, 'text of a row in the output')
  return { status, stdout }
}

test('equal backups pass, and the visit at 23:59 India time is counted on its day', () => {
  const { status, stdout } = compare()
  assert.equal(status, 0)
  assert.match(stdout, /File 2: from Vadodara; visits on 2026-01-15: Vasna 2 \(1 in Trash\), Vadodara 1 \(0 in Trash\); not sent: 0/)
  assert.match(stdout, /^same records$/m)
  assert.match(stdout, /^Result: pass$/m)
})

test('a missing visit is seen, in either file', () => {
  for (const both of [[undefined, (rows) => rows.visits.pop()], [(rows) => rows.visits.pop(), () => {}]]) {
    const { status, stdout } = compare(...both)
    assert.equal(status, 1)
    assert.match(stdout, /visits: 1 missing from one file, 0 different/)
    assert.match(stdout, /^the records differ$/m)
  }
})

test('one different letter is seen', () => {
  const { status, stdout } = compare(() => {}, (rows) => (rows.visits[0].complain = 'secret complainT'))
  assert.equal(status, 1)
  assert.match(stdout, /visits: 0 missing from one file, 1 different/)
})

test('an unsent row fails, also when the records are the same', () => {
  const { status, stdout } = compare(() => {}, (rows) => (rows.patients[0].sync_status = 'pending'))
  assert.equal(status, 1)
  assert.match(stdout, /File 2: .*not sent: 1/)
  assert.match(stdout, /^same records$/m)
})

test('a day with visits of one unit only fails: 00:01 India time is the next day', () => {
  const { status, stdout } = compare((rows) => (rows.visits[2].visit_date = `${DAY}T18:31:00.000Z`))
  assert.equal(status, 1)
  assert.match(stdout, /Vadodara 0 /)
  assert.match(stdout, /^Result: fail$/m)
})

test('two files of one unit fail', () => {
  const { status, stdout } = compare(undefined, undefined, 'vasna')
  assert.equal(status, 1)
  assert.match(stdout, /^both files are from the same unit/m)
  assert.match(stdout, /^Result: fail$/m)
})

test('a unit whose visits of the day are all in Trash fails', () => {
  const { status, stdout } = compare((rows) => (rows.visits[2].deleted_at = `${DAY}T19:00:00.000Z`))
  assert.equal(status, 1)
  assert.match(stdout, /Vadodara 1 \(1 in Trash\)/)
  assert.match(stdout, /^Result: fail$/m)
})
