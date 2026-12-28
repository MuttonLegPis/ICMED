import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { createMiddleware } from 'hono/factory'
import { jwtVerify, SignJWT } from 'jose'
import { z } from 'zod'
import { verifyPassword } from './password'

type AuthEnv = {
  Bindings: Env & { JWT_SECRET?: string }
  Variables: { userId: string; clinicId: string }
}

const MAX_FAILURES = 10
const LOCK_MS = 15 * 60 * 1000
const TOKEN_SECONDS = 12 * 60 * 60

const credentials = z.object({
  username: z.string().trim().toLowerCase().min(1).max(64),
  password: z.string().min(1).max(256),
})

function signingKey(secret: string | undefined) {
  return secret && secret.length >= 32 ? new TextEncoder().encode(secret) : null
}

export const authRoutes = new Hono<AuthEnv>()

authRoutes.post(
  '/login',
  bodyLimit({ maxSize: 4096, onError: (c) => c.json({ error: 'invalid_request' }, 400) }),
  async (c) => {
    const body = credentials.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'invalid_request' }, 400)
    const key = signingKey(c.env.JWT_SECRET)
    if (!key) return c.json({ error: 'server_error' }, 500)

    const { username, password } = body.data
    const now = Date.now()
    const nowIso = new Date(now).toISOString()

    // The attempt is counted before the password is checked, in one statement, so parallel
    // guesses cannot get past the limit. A locked row matches nothing, so its lock never moves.
    // An expired lock restarts the count.
    const user = await c.env.DB.prepare(
      `UPDATE users SET
         failed_attempts = CASE WHEN locked_until IS NULL THEN failed_attempts + 1 ELSE 1 END,
         locked_until = CASE WHEN locked_until IS NULL AND failed_attempts + 1 >= ?3 THEN ?4 END
       WHERE username = ?1 AND deleted_at IS NULL AND (locked_until IS NULL OR locked_until <= ?2)
       RETURNING id, password_hash, password_salt, token_version, clinic_id, updated_at`,
    )
      .bind(username, nowIso, MAX_FAILURES, new Date(now + LOCK_MS).toISOString())
      .first<{
        id: string
        password_hash: string
        password_salt: string
        token_version: number
        clinic_id: string
        updated_at: string
      }>()

    if (!user) {
      const locked = await c.env.DB.prepare(
        'SELECT locked_until FROM users WHERE username = ? AND deleted_at IS NULL AND locked_until > ?',
      )
        .bind(username, nowIso)
        .first<{ locked_until: string }>()
      if (locked) {
        const retry = Math.ceil((Date.parse(locked.locked_until) - now) / 1000)
        return c.json({ error: 'locked', retry_after_seconds: retry }, 429)
      }
    }

    // An unknown username is still hashed, against a dummy salt, and gets the same answer.
    const valid = await verifyPassword(password, user?.password_salt ?? '00'.repeat(16), user?.password_hash ?? '00'.repeat(32))
    if (!user || !valid) return c.json({ error: 'invalid_credentials' }, 401)

    await c.env.DB.prepare('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?').bind(user.id).run()

    const issuedAt = Math.floor(now / 1000)
    const expiresAt = issuedAt + TOKEN_SECONDS
    const token = await new SignJWT({ clinic_id: user.clinic_id, tv: user.token_version })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuedAt(issuedAt)
      .setExpirationTime(expiresAt)
      .sign(key)

    return c.json({
      token,
      expires_at: new Date(expiresAt * 1000).toISOString(),
      server_time: nowIso,
      user: { id: user.id, username, clinic_id: user.clinic_id, updated_at: user.updated_at },
    })
  },
)

export const requireToken = createMiddleware<AuthEnv>(async (c, next) => {
  const key = signingKey(c.env.JWT_SECRET)
  if (!key) return c.json({ error: 'server_error' }, 500)

  const token = c.req.header('Authorization')?.match(/^Bearer (.+)$/)?.[1]
  if (!token) return c.json({ error: 'unauthorized' }, 401)
  const verified = await jwtVerify(token, key, { algorithms: ['HS256'], requiredClaims: ['sub', 'tv', 'exp'] }).catch(() => null)
  if (!verified) return c.json({ error: 'unauthorized' }, 401)

  // Read on every request so a password reset or a deleted account ends the token at once.
  const user = await c.env.DB.prepare('SELECT id, clinic_id FROM users WHERE id = ? AND token_version = ? AND deleted_at IS NULL')
    .bind(verified.payload.sub, verified.payload.tv)
    .first<{ id: string; clinic_id: string }>()
  if (!user) return c.json({ error: 'unauthorized' }, 401)

  c.set('userId', user.id)
  c.set('clinicId', user.clinic_id)
  await next()
})
