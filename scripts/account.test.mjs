import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildAccountSql, checkPasswords, parseArgs, startedDirectly, TARGETS } from './account.mjs'

// The fixed check value shared with the Worker tests and the Rust client.
const account = {
  unit: 'vasna',
  password: 'test-password-1',
  saltHex: '00112233445566778899aabbccddeeff',
  id: '11111111-2222-4333-8444-555555555555',
  now: '2026-01-01T00:00:00.000Z',
}
const HASH = '8d1c01d916826866098de1e058d7ce125f5656004aea183eeafcfd297ca0860d'
const script = fileURLToPath(new URL('./account.mjs', import.meta.url))

function run(...args) {
  return spawnSync(process.execPath, [script, ...args], { input: '', encoding: 'utf8' })
}

test('the fixed check value gives the documented hash, and the SQL never holds the password', () => {
  const sql = buildAccountSql(account)
  assert.ok(sql.includes(HASH))
  assert.ok(!sql.includes(account.password))
})

test('the first run creates the account and the second resets it', () => {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../worker/migrations/0001_initial.sql', import.meta.url), 'utf8'))
  const row = () => ({ ...db.prepare('SELECT * FROM users').get() })

  db.exec(buildAccountSql(account))
  const first = row()
  assert.equal(first.username, 'vasna')
  assert.equal(first.clinic_id, 'vasna')
  assert.equal(first.password_hash, HASH)
  assert.equal(first.token_version, 1)

  db.exec("UPDATE users SET failed_attempts = 10, locked_until = '2099-01-01', deleted_at = '2026-01-02'")
  const saltHex = 'f'.repeat(32)
  const now = '2026-02-01T00:00:00.000Z'
  db.exec(buildAccountSql({ ...account, password: 'another-password', saltHex, id: crypto.randomUUID(), now }))
  const second = row()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1)
  assert.equal(second.id, first.id)
  assert.notEqual(second.password_hash, first.password_hash)
  assert.equal(second.password_salt, saltHex)
  assert.equal(second.token_version, 2)
  assert.equal(second.updated_at, now)
  assert.deepEqual([second.failed_attempts, second.locked_until, second.deleted_at], [0, null, null])
})

test('bad values never reach the SQL', () => {
  assert.throws(() => buildAccountSql({ ...account, unit: 'surat' }), /vasna or vadodara/)
  assert.throws(() => buildAccountSql({ ...account, password: '' }), /1 to 256/)
  assert.throws(() => buildAccountSql({ ...account, password: 'a'.repeat(257) }), /1 to 256/)
  for (const bad of [{ saltHex: "'; --" }, { id: "x' OR 1" }, { now: "2026'" }]) {
    assert.throws(() => buildAccountSql({ ...account, ...bad }), /Invalid/)
  }
})

test('arguments and entries are checked', () => {
  assert.deepEqual(parseArgs(['--unit', 'vadodara', '--staging']), { unit: 'vadodara', target: 'staging' })
  assert.throws(() => parseArgs(['--unit', 'surat', '--local']), /vasna or vadodara/)
  assert.throws(() => parseArgs(['--unit', 'vasna']), /exactly one/)
  assert.throws(() => parseArgs(['--unit', 'vasna', '--local', '--production']), /exactly one/)
  assert.throws(() => checkPasswords('test-password-1', 'test-password-2'), /do not match/)
  assert.throws(() => checkPasswords('', ''), /1 to 256/)
})

test('a password given as an argument is refused and not repeated', () => {
  for (const args of [['--password', 'hunter2hunter2'], ['--password=hunter2hunter2'], ['hunter2hunter2']]) {
    const result = run('--unit', 'vasna', '--local', ...args)
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /never passed as an argument/)
    assert.ok(!(result.stdout + result.stderr).includes('hunter2'))
  }
})

test('without a terminal it stops and says so', () => {
  const result = run('--unit', 'vasna', '--local')
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /terminal is needed/)
})

test('a script still runs where Node has no import.meta.main', () => {
  assert.ok(startedDirectly({ filename: process.argv[1] }))
  assert.ok(!startedDirectly({ filename: script }))
  assert.ok(!startedDirectly({ main: false, filename: process.argv[1] }))
})

test('the production target names the top-level environment, whatever CLOUDFLARE_ENV says', () => {
  assert.deepEqual(TARGETS.production, ['--env=', '--remote'])
})
