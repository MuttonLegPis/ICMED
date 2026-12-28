import { exports } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import app from '../src/index'

app.get('/test-throws', () => {
  throw new Error('secret detail')
})

test('an unknown route is a JSON 404', async () => {
  const res = await exports.default.fetch('https://example.com/nope')
  expect(res.status).toBe(404)
  expect(await res.json()).toEqual({ error: 'not_found' })
})

test('an unhandled error is a 500 without detail', async () => {
  const res = await app.request('/test-throws')
  expect(res.status).toBe(500)
  expect(await res.json()).toEqual({ error: 'server_error' })
})
