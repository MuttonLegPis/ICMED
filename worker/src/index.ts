import { Hono } from 'hono'
import { authRoutes, requireToken } from './auth'
import { syncRoutes } from './sync'

const app = new Hono<{ Bindings: Env }>()

app.route('/auth', authRoutes)
app.use('/sync/*', requireToken)
app.route('/sync', syncRoutes)

app.notFound((c) => c.json({ error: 'not_found' }, 404))

app.onError((err, c) => {
  // Name only: error messages can quote the request body (passwords, patient data).
  console.error('unhandled', c.req.method, c.req.path, err.name)
  return c.json({ error: 'server_error' }, 500)
})

export default app
