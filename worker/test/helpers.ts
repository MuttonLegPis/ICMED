import { env, exports } from 'cloudflare:workers'

// The fixed check value shared with scripts/account.mjs and the Rust client.
export const PASSWORD = 'test-password-1'
export const SALT = '00112233445566778899aabbccddeeff'
export const HASH = '8d1c01d916826866098de1e058d7ce125f5656004aea183eeafcfd297ca0860d'

export async function resetDb() {
  await env.DB.batch(
    ['DELETE FROM patients', 'DELETE FROM case_files', 'DELETE FROM visits', 'DELETE FROM users', 'UPDATE sync_counter SET value = 0']
      .map((sql) => env.DB.prepare(sql)),
  )
}

export async function seedUser(overrides: Record<string, string | number | null> = {}) {
  const user = {
    id: crypto.randomUUID(),
    username: 'vasna',
    password_hash: HASH,
    password_salt: SALT,
    token_version: 1,
    failed_attempts: 0,
    locked_until: null,
    clinic_id: 'vasna',
    updated_at: '2026-01-01T00:00:00.000Z',
    deleted_at: null,
    ...overrides,
  }
  const columns = Object.keys(user)
  await env.DB.prepare(`INSERT INTO users (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`)
    .bind(...Object.values(user))
    .run()
  return user
}

export const AT = '2026-03-01T10:00:00.000Z'

export type Change = { table: string; row: Record<string, unknown> }

const rowBase = () => ({ id: crypto.randomUUID(), clinic_id: 'vasna', updated_at: AT, deleted_at: null, trash_group_id: null })

export function patient(overrides: Record<string, unknown> = {}): Change {
  return {
    table: 'patients',
    row: { ...rowBase(), patient_code: 'VS-1', full_name: 'Test Person', phone: null, age: 40, age_recorded_on: '2026-03-01', gender: 'female', address: null, ...overrides },
  }
}

export function caseFile(overrides: Record<string, unknown> = {}): Change {
  return { table: 'case_files', row: { ...rowBase(), patient_id: crypto.randomUUID(), opened_date: '2026-03-01', ...overrides } }
}

export function visit(overrides: Record<string, unknown> = {}): Change {
  return {
    table: 'visits',
    row: { ...rowBase(), case_file_id: crypto.randomUUID(), visit_date: AT, complain: '<p>a</p>', treatment: null, footnote: null, ...overrides },
  }
}

export async function token(username = 'vasna') {
  await seedUser({ username, clinic_id: username })
  return (await (await login(username, PASSWORD)).json<{ token: string }>()).token
}

export function push(bearer: string, changes: Change[]) {
  return pushBody(bearer, JSON.stringify({ changes }))
}

export function pushBody(bearer: string, body: string) {
  return exports.default.fetch('https://example.com/sync/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bearer}` },
    body,
  })
}

export function pull(bearer: string, since?: number | string) {
  return exports.default.fetch(`https://example.com/sync/pull${since === undefined ? '' : `?since=${since}`}`, {
    headers: { Authorization: `Bearer ${bearer}` },
  })
}

export function login(username: string, password: string) {
  return exports.default.fetch('https://example.com/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
}
