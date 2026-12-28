import { env, exports } from 'cloudflare:workers'
import { SignJWT, UnsecuredJWT } from 'jose'
import { beforeEach, describe, expect, test } from 'vitest'
import app from '../src/index'
import { login, PASSWORD, resetDb, seedUser } from './helpers'

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
const WRONG = 'wrong-password'

type LoginBody = { token: string; expires_at: string; server_time: string; user: unknown }

function userState() {
  return env.DB.prepare('SELECT failed_attempts, locked_until FROM users').first<{
    failed_attempts: number
    locked_until: string | null
  }>()
}

async function failTimes(count: number) {
  for (let i = 0; i < count; i++) expect((await login('vasna', WRONG)).status).toBe(401)
}

function post(body: string) {
  return exports.default.fetch('https://example.com/auth/login', { method: 'POST', body })
}

function pull(authorization?: string) {
  return exports.default.fetch('https://example.com/sync/pull', {
    headers: authorization ? { Authorization: authorization } : {},
  })
}

function sign(sub: string, { tv = 1, expiresIn = 3600, secret = env.JWT_SECRET, alg = 'HS256' } = {}) {
  return new SignJWT({ clinic_id: 'vasna', tv })
    .setProtectedHeader({ alg })
    .setSubject(sub)
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresIn)
    .sign(new TextEncoder().encode(secret))
}

beforeEach(resetDb)

describe('POST /auth/login', () => {
  test('the fixed check value logs in with a 12 hour token', async () => {
    const user = await seedUser()
    const res = await login('  VASNA ', PASSWORD)
    expect(res.status).toBe(200)
    const body = await res.json<LoginBody>()
    expect(body).toEqual({
      token: expect.any(String),
      expires_at: expect.stringMatching(ISO),
      server_time: expect.stringMatching(ISO),
      user: { id: user.id, username: 'vasna', clinic_id: 'vasna', updated_at: user.updated_at },
    })
    const hours = (Date.parse(body.expires_at) - Date.parse(body.server_time)) / 3_600_000
    expect(hours).toBeCloseTo(12, 2)
    expect((await pull(`Bearer ${body.token}`)).status).toBe(404)
  })

  test('a wrong password and an unknown username look the same', async () => {
    await seedUser()
    const wrong = await login('vasna', WRONG)
    const unknown = await login('nobody', PASSWORD)
    expect([wrong.status, unknown.status]).toEqual([401, 401])
    expect(await wrong.json()).toEqual({ error: 'invalid_credentials' })
    expect(await unknown.json()).toEqual({ error: 'invalid_credentials' })
  })

  test('a deleted user cannot log in', async () => {
    await seedUser({ deleted_at: '2026-01-02T00:00:00.000Z' })
    expect((await login('vasna', PASSWORD)).status).toBe(401)
  })

  test('ten wrong passwords lock the account without the lock moving', async () => {
    await seedUser()
    await failTimes(10)
    const { locked_until } = (await userState())!

    const res = await login('vasna', PASSWORD)
    expect(res.status).toBe(429)
    const body = await res.json<{ error: string; retry_after_seconds: number }>()
    expect(body.error).toBe('locked')
    expect(body.retry_after_seconds).toBeGreaterThan(0)
    expect(body.retry_after_seconds).toBeLessThanOrEqual(900)
    expect((await userState())!.locked_until).toBe(locked_until)
  })

  test('an expired lock restarts the count and success clears it', async () => {
    await seedUser({ failed_attempts: 10, locked_until: new Date(Date.now() - 1000).toISOString() })
    await failTimes(1)
    expect(await userState()).toEqual({ failed_attempts: 1, locked_until: null })
    expect((await login('vasna', PASSWORD)).status).toBe(200)
    expect(await userState()).toEqual({ failed_attempts: 0, locked_until: null })
  })

  test('parallel guesses get no more than ten password checks', async () => {
    await seedUser()
    const statuses = (await Promise.all(Array.from({ length: 15 }, () => login('vasna', WRONG)))).map((r) => r.status)
    expect(statuses.filter((s) => s === 401)).toHaveLength(10)
    expect(statuses.filter((s) => s === 429)).toHaveLength(5)
  })

  test.each([
    ['not JSON', 'nope'],
    ['no password', '{"username":"vasna"}'],
    ['empty username', '{"username":"  ","password":"x"}'],
    ['long username', JSON.stringify({ username: 'a'.repeat(65), password: 'x' })],
    ['long password', JSON.stringify({ username: 'vasna', password: 'a'.repeat(257) })],
    ['over 4 KB', JSON.stringify({ username: 'vasna', password: 'x', pad: 'a'.repeat(5000) })],
  ])('%s is a 400', async (_, body) => {
    const res = await post(body)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'invalid_request' })
  })

  test('it is the only route under /auth', () => {
    const routes = app.routes.filter((r) => r.path.startsWith('/auth')).map((r) => `${r.method} ${r.path}`)
    expect([...new Set(routes)]).toEqual(['POST /auth/login'])
  })

  test('a short secret signs nothing', async () => {
    await seedUser()
    const bindings = { DB: env.DB, JWT_SECRET: 'short' }
    const body = JSON.stringify({ username: 'vasna', password: PASSWORD })
    expect((await app.request('/auth/login', { method: 'POST', body }, bindings)).status).toBe(500)
    expect((await app.request('/sync/pull', {}, bindings)).status).toBe(500)
  })
})

describe('/sync token check', () => {
  test('a valid token passes', async () => {
    const { id } = await seedUser()
    expect((await pull(`Bearer ${await sign(id)}`)).status).toBe(404)
  })

  test.each<[string, (id: string) => Promise<string | undefined>]>([
    ['no header', async () => undefined],
    ['garbage', async () => 'Bearer garbage'],
    ['a wrong secret', async (id) => `Bearer ${await sign(id, { secret: 'x'.repeat(40) })}`],
    ['alg none', async (id) => `Bearer ${new UnsecuredJWT({ tv: 1 }).setSubject(id).setExpirationTime('1h').encode()}`],
    ['another algorithm', async (id) => `Bearer ${await sign(id, { alg: 'HS512' })}`],
    ['an expired token', async (id) => `Bearer ${await sign(id, { expiresIn: -60 })}`],
    ['an old token_version', async (id) => `Bearer ${await sign(id, { tv: 0 })}`],
    ['an unknown user', async () => `Bearer ${await sign(crypto.randomUUID())}`],
  ])('%s is refused', async (_, header) => {
    const { id } = await seedUser()
    const res = await pull(await header(id))
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'unauthorized' })
  })

  test('a deleted user is refused', async () => {
    const { id } = await seedUser({ deleted_at: '2026-01-02T00:00:00.000Z' })
    expect((await pull(`Bearer ${await sign(id)}`)).status).toBe(401)
  })
})
