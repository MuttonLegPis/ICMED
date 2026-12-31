// Creates a unit's login, or resets its password:
//   node scripts/account.mjs --unit vasna|vadodara --local|--staging|--production
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { runWrangler } from './wrangler.mjs'

const UNITS = ['vasna', 'vadodara']
export const TARGETS = {
  local: ['--local'],
  staging: ['--env', 'staging', '--remote'],
  // Named, so a CLOUDFLARE_ENV left in the shell cannot send --production elsewhere.
  production: ['--env=', '--remote'],
}
const USAGE = 'Usage: node scripts/account.mjs --unit vasna|vadodara --local|--staging|--production'

function checkUnit(unit) {
  if (!UNITS.includes(unit)) throw new Error('The unit must be vasna or vadodara.')
}

// The Worker refuses a password over 256, so a longer one would make an unusable account.
function checkPassword(password) {
  if (password.length < 1 || password.length > 256) throw new Error('The password must be 1 to 256 characters.')
}

export function checkPasswords(first, second) {
  checkPassword(first)
  if (first !== second) throw new Error('The two passwords do not match.')
}

// Error messages never repeat an argument: it may be a password typed by mistake.
export function parseArgs(argv) {
  let unit
  const targets = []
  for (let i = 0; i < argv.length; i++) {
    const target = Object.keys(TARGETS).find((name) => argv[i] === `--${name}`)
    if (argv[i] === '--unit') unit = argv[++i]
    else if (target) targets.push(target)
    else throw new Error(`Unknown argument. A password is never passed as an argument; you will be asked for it.\n${USAGE}`)
  }
  checkUnit(unit)
  if (targets.length !== 1) throw new Error(`Give exactly one of --local, --staging or --production.\n${USAGE}`)
  return { unit, target: targets[0] }
}

// wrangler takes SQL text, so every value placed in it is generated here or matched strictly.
export function buildAccountSql({ unit, password, saltHex, id, now }) {
  checkUnit(unit)
  checkPassword(password)
  if (!/^[0-9a-f]{32}$/.test(saltHex)) throw new Error('Invalid salt.')
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) throw new Error('Invalid id.')
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(now)) throw new Error('Invalid time.')
  // Same rule as worker/src/password.ts: sha256(salt bytes || utf8 password).
  const hash = createHash('sha256').update(Buffer.from(saltHex, 'hex')).update(password, 'utf8').digest('hex')
  return `INSERT INTO users (id, username, password_hash, password_salt, clinic_id, updated_at)
VALUES ('${id}', '${unit}', '${hash}', '${saltHex}', '${unit}', '${now}')
ON CONFLICT(username) DO UPDATE SET
  password_hash = excluded.password_hash,
  password_salt = excluded.password_salt,
  updated_at = excluded.updated_at,
  token_version = users.token_version + 1,
  failed_attempts = 0,
  locked_until = NULL,
  deleted_at = NULL;
`
}

// Gives the local database in persistTo a unit's login, for the scripts that test against it.
export function seedLocalLogin(password, persistTo, unit = 'vasna') {
  const file = join(persistTo, 'account.sql')
  writeFileSync(file, buildAccountSql({ unit, password,saltHex: randomBytes(16).toString('hex'), id: randomUUID(), now: new Date().toISOString() }))
  const result = runWrangler(['d1', 'execute', 'DB', '--local', '--persist-to', persistTo, '--file', file, '--yes'], { stdio: 'ignore' })
  if (result.status !== 0) throw new Error('seed account: wrangler d1 execute failed')
}

// import.meta.main is missing before Node 22.18 and 24.2, where a script did nothing and exited 0.
export function startedDirectly(meta) {
  return meta.main ?? process.argv[1] === meta.filename
}

function askHidden(question) {
  process.stdout.write(question)
  // readline puts the terminal in raw mode and writes to a sink, so nothing typed is shown.
  const sink = new Writable({ write: (chunk, encoding, done) => done() })
  const rl = createInterface({ input: process.stdin, output: sink, terminal: true, historySize: 0 })
  return new Promise((resolve, reject) => {
    const cancel = () => reject(new Error('Cancelled.'))
    rl.on('SIGINT', () => rl.close())
    rl.on('close', cancel)
    rl.question('', (answer) => {
      rl.off('close', cancel)
      rl.close()
      process.stdout.write('\n')
      resolve(answer)
    })
  })
}

async function main() {
  const { unit, target } = parseArgs(process.argv.slice(2))
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('A terminal is needed to type the password. Run this in PowerShell or Windows Terminal.')
  }
  console.log(`This creates or resets the login for unit "${unit}" in the ${target} database.`)
  const password = await askHidden('New password: ')
  checkPassword(password)
  checkPasswords(password, await askHidden('Type it again: '))

  const sql = buildAccountSql({
    unit,
    password,
    saltHex: randomBytes(16).toString('hex'),
    id: randomUUID(),
    now: new Date().toISOString(),
  })
  // The user's temp folder is closed to other normal Windows users.
  const dir = mkdtempSync(join(tmpdir(), 'icmed-account-'))
  try {
    const file = join(dir, 'account.sql')
    writeFileSync(file, sql)
    const result = runWrangler(['d1', 'execute', 'DB', ...TARGETS[target], '--file', file, '--yes'], { stdio: 'ignore' })
    if (result.status !== 0) {
      throw new Error(`Failed for unit "${unit}" (${target}). Check that the migrations are applied and, for a cloud target, that the Cloudflare sign-in is set.`)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  console.log(`Done: the login for unit "${unit}" (${target}) is set.`)
}

if (startedDirectly(import.meta)) {
  await main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
