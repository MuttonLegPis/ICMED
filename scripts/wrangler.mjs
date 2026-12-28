import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { connect, createServer } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const workerDir = fileURLToPath(new URL('../worker/', import.meta.url))
const wrangler = fileURLToPath(new URL('../worker/node_modules/wrangler/bin/wrangler.js', import.meta.url))

// Node with an argument array and no shell: Windows cannot start npx.cmd without one.
export function runWrangler(args, options) {
  return spawnSync(process.execPath, [wrangler, ...args], { cwd: workerDir, encoding: 'utf8', ...options })
}

const listen = (port) =>
  new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      const { port: bound } = server.address()
      server.close(() => resolve(bound))
    })
  })

// Windows allows a 127.0.0.1 bind beside another program's 0.0.0.0 one, so listening is not proof.
const answers = (port) =>
  new Promise((resolve) => {
    const socket = connect(port, '127.0.0.1', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
  })

// Migrates a local D1 in persistTo and serves the Worker on 127.0.0.1. Pass the same
// --persist-to to runWrangler, or it reads and writes a different database.
export async function startLocalWorker({ persistTo, port }) {
  const persist = ['--persist-to', persistTo]
  const busy = () => new Error(`Port ${port} is already in use.`)
  if (port && (await answers(port))) throw busy()
  const free = await listen(port ?? 0).catch(() => {
    throw busy()
  })

  const migrated = runWrangler(['d1', 'migrations', 'apply', 'DB', '--local', ...persist])
  if (migrated.status !== 0) throw new Error(`The local migrations failed.\n${migrated.stdout}${migrated.stderr}`)

  // The secret is new for every run and is never written to a file.
  const secret = `JWT_SECRET:${randomBytes(32).toString('hex')}`
  const args = ['dev', '--ip', '127.0.0.1', '--port', String(free), '--var', secret, '--show-interactive-dev-session', 'false', ...persist]
  const child = spawn(process.execPath, [wrangler, ...args], { cwd: workerDir, stdio: ['ignore', 'pipe', 'pipe'] })
  let output = ''
  const collect = (chunk) => (output = (output + chunk).slice(-4000))
  child.stdout.on('data', collect)
  child.stderr.on('data', collect)
  const exited = new Promise((resolve) => child.once('exit', resolve))
  const running = () => child.exitCode === null && child.signalCode === null

  async function stop() {
    if (!running()) return
    // wrangler dev starts child processes, which Windows leaves behind unless the tree is ended.
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'])
    else child.kill()
    await exited
  }

  const url = `http://127.0.0.1:${free}`
  const deadline = Date.now() + 60_000
  while (running() && Date.now() < deadline) {
    if (await fetch(url, { signal: AbortSignal.timeout(2000) }).then(() => true, () => false)) return { url, stop }
    await sleep(250)
  }
  await stop()
  throw new Error(`wrangler dev did not answer on ${url}.\n${output}`)
}
