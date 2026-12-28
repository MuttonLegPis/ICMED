// Checks the real app window. Run `npm run app:build` first, then `node scripts/app-smoke.mjs`.
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { basename, isAbsolute, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as sleep } from 'node:timers/promises'

const DEV_ID = 'com.icmed.clinic.dev'
const HEADING = 'Set up this PC'
const exe = resolve(import.meta.dirname, '../target/debug/icmed.exe')
const localAppData = process.env.LOCALAPPDATA ?? ''
const dataDir = join(localAppData, DEV_ID)

const step = (name) => console.log(`- ${name}`)

async function freePort() {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  server.close()
  return port
}

// No CDP domain is enabled, so the next message is always the reply.
async function pageText(ws) {
  const params = { expression: 'document.body.innerText', returnByValue: true }
  ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params }))
  const [message] = await once(ws, 'message', { signal: AbortSignal.timeout(5000) })
  return JSON.parse(message.data).result?.result?.value ?? ''
}

async function connect(port) {
  const reply = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2000) })
  const page = (await reply.json()).find((target) => target.type === 'page')
  if (!page) return
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await once(ws, 'open', { signal: AbortSignal.timeout(2000) })
  return ws
}

async function waitForHeading(app, port) {
  const deadline = Date.now() + 30_000
  let ws, text, lastError
  while (Date.now() < deadline) {
    if (app.exitCode !== null) throw new Error(`the app exited with code ${app.exitCode}`)
    try {
      ws ??= await connect(port)
      if (ws) text = await pageText(ws)
      if (text?.includes(HEADING)) return ws.close()
    } catch (error) {
      lastError = error
      ws?.close()
      ws = undefined
    }
    await sleep(250)
  }
  ws?.close()
  throw new Error(`no "${HEADING}" after 30 s; page text: ${JSON.stringify(text)}`, { cause: lastError })
}

step('delete the development data folder')
// This deletes a database: only ever the development folder, never a relative path.
if (!isAbsolute(localAppData) || basename(dataDir) !== DEV_ID) {
  throw new Error(`refusing to delete ${dataDir}`)
}
rmSync(dataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })

step('start the app')
if (!existsSync(exe)) throw new Error(`${exe} is missing; run npm run app:build`)
const port = await freePort()
const app = spawn(exe, [], {
  env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}` },
  stdio: 'ignore',
})
try {
  await once(app, 'spawn')

  step(`read "${HEADING}" from the window`)
  await waitForHeading(app, port)

  step('check clinic.db is in WAL mode')
  const db = new DatabaseSync(join(dataDir, 'clinic.db'), { readOnly: true })
  const { journal_mode } = db.prepare('PRAGMA journal_mode').get()
  db.close()
  if (journal_mode !== 'wal') throw new Error(`journal_mode is ${journal_mode}`)
} finally {
  step('stop the app')
  if (app.pid && app.exitCode === null) {
    execFileSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' })
  }
}
console.log('app smoke passed')
