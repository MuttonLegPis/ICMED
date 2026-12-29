// Sets up and logs in through the real app window, against a Worker on this PC.
// Run `npm run app:build` first, then `node scripts/app-smoke.mjs`. App windows open on the desktop.
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, isAbsolute, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as sleep } from 'node:timers/promises'
import { seedLocalLogin } from './account.mjs'
import { startLocalWorker } from './wrangler.mjs'

const DEV_ID = 'com.icmed.clinic.dev'
// The address built into debug builds.
const WORKER_PORT = 8787
const CODE = /\b[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}\b/g
const exe = resolve(import.meta.dirname, '../target/debug/icmed.exe')
const localAppData = process.env.LOCALAPPDATA ?? ''
const dataDir = join(localAppData, DEV_ID)
const password = randomBytes(18).toString('base64url')
const NOTE = 'Invented complaint: mild cough for two days'

const step = (name) => console.log(`- ${name}`)

async function freePort() {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  server.close()
  return port
}

// No CDP domain is enabled, so the next message is always the reply.
async function send(ws, method, params) {
  ws.send(JSON.stringify({ id: 1, method, params }))
  const [message] = await once(ws, 'message', { signal: AbortSignal.timeout(5000) })
  const { result, error } = JSON.parse(message.data)
  if (error || result.exceptionDetails) throw new Error(`${method} failed`)
  return result
}

const run = async (ws, expression) =>
  (await send(ws, 'Runtime.evaluate', { expression, returnByValue: true })).result.value

async function connect(port) {
  const reply = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2000) })
  const page = (await reply.json()).find((target) => target.type === 'page')
  if (!page) return
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await once(ws, 'open', { signal: AbortSignal.timeout(2000) })
  return ws
}

const running = (app) => app.exitCode === null && app.signalCode === null

function launch(port) {
  return spawn(exe, [], {
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}` },
    stdio: 'ignore',
  })
}

async function stop(app) {
  if (!app?.pid || !running(app)) return
  const exited = once(app, 'exit')
  execFileSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' })
  await exited
}

// Starts the app and connects to its page.
async function open() {
  const port = await freePort()
  const app = launch(port)
  await once(app, 'spawn')
  const deadline = Date.now() + 30_000
  let lastError
  while (Date.now() < deadline && running(app)) {
    try {
      const ws = await connect(port)
      if (ws) return { app, ws }
    } catch (error) {
      lastError = error
    }
    await sleep(250)
  }
  await stop(app)
  throw new Error('no page in the app window', { cause: lastError })
}

async function waitFor(ws, ...texts) {
  const deadline = Date.now() + 30_000
  let text = ''
  while (Date.now() < deadline) {
    text = (await run(ws, 'document.body.innerText')) ?? ''
    if (texts.every((wanted) => text.includes(wanted))) return text
    await sleep(250)
  }
  // The page may be showing the recovery code.
  const shown = JSON.stringify(text.replace(CODE, '<code>').replaceAll(password, '<password>'))
  throw new Error(`no "${texts.join('" and "')}" after 30 s; page text: ${shown}`)
}

// Typed the way a keyboard would, so Vue sees it. `element` is a JavaScript expression.
async function typeInto(ws, element, text) {
  await run(ws, `${element}.select()`)
  await run(ws, `${element}.focus()`)
  await send(ws, 'Input.insertText', { text })
}

const type = (ws, selector, text) => typeInto(ws, `document.querySelector('${selector}')`, text)

// Finds a field by its label, the way a person would.
const typeInField = (ws, label, text) =>
  typeInto(ws, `[...document.querySelectorAll('label')].find((l) => l.textContent.trim() === '${label}').control`, text)

// A box is found by its label too, but it has no select().
async function typeInBox(ws, label, text) {
  await run(ws, `[...document.querySelectorAll('[role=textbox]')].find((b) => document.getElementById(b.getAttribute('aria-labelledby')).textContent.trim() === '${label}').focus()`)
  await send(ws, 'Input.insertText', { text })
}

const press = (ws, label) =>
  run(ws, `[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '${label}').click()`)

async function pressEnter(ws) {
  const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }
  await send(ws, 'Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...key })
  await send(ws, 'Input.dispatchKeyEvent', { type: 'keyUp', ...key })
}

// This deletes a database: only ever the development folder, never a relative path.
if (!isAbsolute(localAppData) || basename(dataDir) !== DEV_ID) {
  throw new Error(`refusing to delete ${dataDir}`)
}
if (!existsSync(exe)) throw new Error(`${exe} is missing; run npm run app:build`)

const state = mkdtempSync(join(tmpdir(), 'icmed-app-smoke-'))
let worker, app, ws
try {
  step(`start a local Worker on port ${WORKER_PORT}`)
  worker = await startLocalWorker({ persistTo: state, port: WORKER_PORT })
  seedLocalLogin(password, state)

  step('delete the development data folder')
  rmSync(dataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })

  step('set up this PC in the window')
  ;({ app, ws } = await open())
  await waitFor(ws, 'Set up this PC', 'Unit ID')
  await type(ws, 'input:not([type=password])', 'vasna')
  await type(ws, 'input[type=password]', password)
  await press(ws, 'Set up this PC')
  const text = await waitFor(ws, 'Save your recovery code')
  if (!text.match(CODE)) throw new Error('no recovery code in four groups of four')
  await run(ws, `document.querySelector('input[type=checkbox]').click()`)
  await press(ws, 'Finish setup')
  await waitFor(ws, 'Vasna Unit', 'No patients yet')

  step('register a patient and open the case file')
  await press(ws, 'New patient')
  await waitFor(ws, 'Save patient')
  await typeInField(ws, 'Name', 'Test Patient')
  await run(ws, `document.querySelector('input[type=radio][value=female]').click()`)
  await press(ws, 'Save patient')
  await waitFor(ws, 'VAS-0001', 'Test Patient')
  await press(ws, 'Back to patients')
  await waitFor(ws, 'Recent patients', 'VAS-0001', 'Test Patient')

  step('be warned about the same name in the other order, and register anyway')
  await press(ws, 'New patient')
  await waitFor(ws, 'Save patient')
  await typeInField(ws, 'Name', 'Patient Test')
  await waitFor(ws, 'Possible existing patient', 'VAS-0001')
  await run(ws, `document.querySelector('input[type=radio][value=male]').click()`)
  await press(ws, 'Save patient')
  await waitFor(ws, 'VAS-0002', 'Patient Test')
  await press(ws, 'Back to patients')
  await waitFor(ws, 'Recent patients', 'VAS-0002')

  step('open the case file from the list, and go back to the same patient')
  await press(ws, 'Test Patient')
  await waitFor(ws, 'Back to patients', 'No visits yet')
  await press(ws, 'Back to patients')
  await waitFor(ws, 'Recent patients', 'Test Patient')
  const focused = await run(ws, 'document.activeElement.textContent.trim()')
  if (focused !== 'Test Patient') throw new Error(`focus is on "${focused}", not the patient's name`)

  step('a second start exits and leaves the first running')
  const second = launch(await freePort())
  try {
    await once(second, 'exit', { signal: AbortSignal.timeout(10_000) })
  } catch {
    throw new Error('the second process was still running after 10 s')
  } finally {
    await stop(second)
  }
  if (!running(app)) throw new Error('the first process stopped')

  step('write a visit note and wait until it has saved itself')
  await press(ws, 'Test Patient')
  await waitFor(ws, 'Back to patients', 'No visits yet')
  await press(ws, 'New visit')
  await waitFor(ws, 'Complain', 'Done')
  await typeInBox(ws, 'Complain', NOTE)
  await waitFor(ws, 'Saved')

  step('stop the app and the Worker, then start the app again')
  ws.close()
  await stop(app)
  await worker.stop()
  ;({ app, ws } = await open())
  await waitFor(ws, 'Log in to Vasna')

  step('a wrong password is refused offline')
  await type(ws, 'input[type=password]', `${password}x`)
  await press(ws, 'Log in to Vasna')
  await waitFor(ws, 'Wrong password')

  step('the right password opens Home offline')
  await type(ws, 'input[type=password]', password)
  await press(ws, 'Log in to Vasna')
  await waitFor(ws, 'Vasna Unit', 'VAS-0001', 'Test Patient')

  step('find the patient by code, with the button and with Enter')
  await typeInField(ws, 'Find by patient code', '1')
  await press(ws, 'Open file')
  await waitFor(ws, 'Back to patients', 'Test Patient', NOTE)
  await press(ws, 'Back to patients')
  await waitFor(ws, 'Recent patients', 'Test Patient')
  await typeInField(ws, 'Find by patient code', '1')
  await pressEnter(ws)
  await waitFor(ws, 'Back to patients', 'Test Patient')

  step('edit the patient offline, and see the new name on the case file and the list')
  await press(ws, 'Edit patient')
  await waitFor(ws, 'Save changes')
  await typeInField(ws, 'Name', 'Edited Patient')
  await press(ws, 'Save changes')
  await waitFor(ws, 'Back to patients', 'Edited Patient', 'VAS-0001')
  await press(ws, 'Back to patients')
  await waitFor(ws, 'Recent patients', 'Edited Patient')

  step('check clinic.db: WAL mode, the edited name, two patients with one case file each, and the visit')
  const db = new DatabaseSync(join(dataDir, 'clinic.db'), { readOnly: true })
  const { journal_mode } = db.prepare('PRAGMA journal_mode').get()
  const patients = db.prepare('SELECT id, full_name, patient_code, clinic_id, sync_status FROM patients ORDER BY patient_code').all()
  const caseFiles = db.prepare('SELECT id, patient_id FROM case_files').all()
  const visits = db.prepare('SELECT case_file_id, clinic_id, sync_status, complain FROM visits').all()
  db.close()
  if (journal_mode !== 'wal') throw new Error(`journal_mode is ${journal_mode}`)
  const rows = patients.map((p) => `${p.full_name} ${p.patient_code} ${p.clinic_id} ${p.sync_status}`).join()
  if (rows !== 'Edited Patient VAS-0001 vasna pending,Patient Test VAS-0002 vasna pending') {
    throw new Error(`unexpected patients: ${JSON.stringify(patients)}`)
  }
  const ids = (list) => list.sort().join()
  if (ids(caseFiles.map((c) => c.patient_id)) !== ids(patients.map((p) => p.id))) {
    throw new Error(`unexpected case files: ${JSON.stringify(caseFiles)}`)
  }
  const file = caseFiles.find((c) => c.patient_id === patients[0].id)
  const found = visits.map((v) => `${v.case_file_id} ${v.clinic_id} ${v.sync_status} ${v.complain}`).join()
  if (found !== `${file.id} vasna pending ${NOTE}`) throw new Error(`unexpected visits: ${JSON.stringify(visits)}`)
} finally {
  step('stop the app and the Worker')
  ws?.close()
  await stop(app)
  await worker?.stop()
  // Windows can hold the database files for a moment after the processes end.
  await rm(state, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => console.error(`left behind: ${state}`))
}
console.log('app smoke passed')
