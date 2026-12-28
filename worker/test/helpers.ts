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

export function login(username: string, password: string) {
  return exports.default.fetch('https://example.com/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
}
