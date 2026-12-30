// Sets up and logs in through the real app window, against a Worker on this PC, then runs a second
// copy as the other unit and checks that both end with the same records.
// Run `npm run app:build` first, then `node scripts/app-smoke.mjs`. App windows open on the desktop.
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { existsSync, mkdtempSync, renameSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, isAbsolute, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as sleep } from 'node:timers/promises'
import { seedLocalLogin } from './account.mjs'
import { startLocalWorker } from './wrangler.mjs'

const DEV_ID = 'com.icmed.clinic.dev'
// The second copy, started with ICMED_DEV_COPY=2.
const DEV2_ID = `${DEV_ID}2`
// The address built into debug builds.
const WORKER_PORT = 8787
const CODE = /\b[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}\b/g
const exe = resolve(import.meta.dirname, '../target/debug/icmed.exe')
const localAppData = process.env.LOCALAPPDATA ?? ''
const dataDirs = [DEV_ID, DEV2_ID].map((id) => join(localAppData, id))
const TABLES = ['patients', 'case_files', 'visits']
const password = randomBytes(18).toString('base64url')
const NOTE = 'Invented complaint: mild cough for two days'
// Long enough to wrap, so that the bullet indent moves the line breaks.
const LONG = Array.from({ length: 60 }, (_, i) => `invented${i}`).join(' ')
const LONG_MARKED = `${LONG.slice(0, 400)}Z${LONG.slice(400)}`
// The shape of Word's clipboard: styled spans, an image and list paragraphs.
const WORD_HTML =
  '<p class="MsoNormal">Known <span style="font-weight:bold">strong</span> <span style="color:red">red</span>' +
  '<img src="https://example.invalid/x.png"></p>' +
  '<p style="mso-list:l0 level1 lfo1"><span style="mso-list:Ignore">· </span>first point</p>' +
  '<p style="mso-list:l0 level1 lfo1"><span style="mso-list:Ignore">· </span>second point</p>'
const FOOTNOTE = 'Invented footnote: ask about the allergy'
const NEW_LINE = 'Invented new line'
const PAST_DAY = '2026-01-15'
// Longer than its cell, so the table has to cut it.
const VADODARA_TREATMENT = `Invented Vadodara treatment:${' rest and fluids,'.repeat(12)}`
const ALLOWED = /^<(\/?(b|i|u|ul|li|div)|br)>$/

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

function launch(port, copy = 1) {
  return spawn(exe, [], {
    env: {
      ...process.env,
      ICMED_DEV_COPY: copy === 2 ? '2' : '',
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}`,
    },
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
async function open(copy = 1) {
  const port = await freePort()
  const app = launch(port, copy)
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

// Asks the window to close, as the X button does, and waits for the question about unsent changes.
async function askToClose(app, ws) {
  execFileSync('taskkill', ['/PID', String(app.pid)], { stdio: 'ignore' })
  await waitFor(ws, 'not sent. Close anyway?')
}

// Answers the question with "Close anyway", and waits for the process to end by itself.
async function closeAnyway(app, ws) {
  const exited = once(app, 'exit', { signal: AbortSignal.timeout(10_000) })
  // The window can be gone before the answer to the press arrives.
  await press(ws, 'Close anyway').catch(() => {})
  try {
    await exited
  } catch {
    throw new Error('the app was still running 10 s after "Close anyway"')
  }
}

// Asks again until `check` gives something, so that no step waits for a fixed time.
async function until(what, check, ms = 30_000) {
  const deadline = Date.now() + ms
  do {
    const found = await check()
    if (found) return found
    await sleep(250)
  } while (Date.now() < deadline)
  throw new Error(`no ${what} after ${ms / 1000} s`)
}

const waitFor = (ws, ...texts) => waitWithin(30_000, ws, ...texts)

async function waitWithin(ms, ws, ...texts) {
  const deadline = Date.now() + ms
  let text = ''
  while (Date.now() < deadline) {
    text = (await run(ws, 'document.body?.innerText')) ?? ''
    if (texts.every((wanted) => text.includes(wanted))) return text
    await sleep(250)
  }
  // The page may be showing the recovery code.
  const shown = JSON.stringify(text.replace(CODE, '<code>').replaceAll(password, '<password>'))
  throw new Error(`no "${texts.join('" and "')}" after ${ms / 1000} s; page text: ${shown}`)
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
const boxOf = (label) =>
  `[...document.querySelectorAll('[role=textbox]')].find((b) => document.getElementById(b.getAttribute('aria-labelledby')).textContent.trim() === '${label}')`

async function typeInBox(ws, label, text) {
  await run(ws, `${boxOf(label)}.focus()`)
  await send(ws, 'Input.insertText', { text })
}

async function typeKeys(ws, text) {
  for (const char of text) {
    await send(ws, 'Input.dispatchKeyEvent', { type: 'keyDown', key: char, text: char })
    await send(ws, 'Input.dispatchKeyEvent', { type: 'keyUp', key: char })
  }
}

async function pressCtrl(ws, letter) {
  const code = letter.toUpperCase()
  const key = { key: letter, code: `Key${code}`, windowsVirtualKeyCode: code.charCodeAt(0), modifiers: 2 }
  await send(ws, 'Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key })
  await send(ws, 'Input.dispatchKeyEvent', { type: 'keyUp', ...key })
}

// A real mouse click, which would take the focus from the box if the button let it.
async function click(ws, label) {
  const { x, y } = await run(ws, `(() => {
    const r = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '${label}').getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })()`)
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send(ws, 'Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
  }
}

async function expectFound(ws, what, expression, wanted) {
  const found = JSON.stringify(await run(ws, expression))
  if (found !== JSON.stringify(wanted)) throw new Error(`${what}: found ${found}`)
}

// The page has scrolled, the header, patient bar and tool row are still stacked at the top, and the caret is below them.
const IN_VIEW = `(() => {
  const head = document.querySelector('header').getBoundingClientRect()
  const bar = document.querySelector('.patient-bar').getBoundingClientRect()
  const tools = document.querySelector('[role=group]').closest('.tools').getBoundingClientRect()
  const selection = getSelection()
  let caret = selection.getRangeAt(0).getBoundingClientRect()
  // An empty line has no caret rectangle of its own.
  if (!caret.height) caret = selection.anchorNode.getBoundingClientRect()
  const ok = scrollY > 0 && Math.abs(head.top) <= 1 && Math.abs(bar.top - head.bottom) <= 1 && Math.abs(tools.top - bar.bottom) <= 1 && caret.top >= tools.bottom - 1 && caret.bottom <= innerHeight + 1
  return ok || { scrollY, head: [head.top, head.bottom], bar: [bar.top, bar.bottom], tools: [tools.top, tools.bottom], caret: [caret.top, caret.bottom], innerHeight }
})()`

// The text of every element of each tag that the selector reaches.
const textsOf = (scope, tags) =>
  `${JSON.stringify(tags)}.map((tag) => [...${scope}.querySelectorAll(tag)].map((e) => e.textContent.trim()))`

// The formatting in the newest visit. The footnote added later may sit inside the first bullet.
const FORMATTED = `${textsOf('document.querySelector("article")', ['.rich-text b', '.rich-text i', '.rich-text u', '.rich-text li'])}
  .map((found) => found.map((text) => text.replace('${FOOTNOTE}', '')))`
const FORMATTING = [['strong', 'bold'], ['slant'], ['under'], ['first point', 'second point', 'itemZ', LONG_MARKED]]

const press = (ws, label) =>
  run(ws, `[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(label)}).click()`)

async function pressEnter(ws) {
  const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }
  await send(ws, 'Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...key })
  await send(ws, 'Input.dispatchKeyEvent', { type: 'keyUp', ...key })
}

// This moves databases aside: only ever the development folders, never a relative path.
if (!isAbsolute(localAppData) || dataDirs.some((dir) => ![DEV_ID, DEV2_ID].includes(basename(dir)))) {
  throw new Error(`refusing to move ${dataDirs.join(' and ')}`)
}
if (!existsSync(exe)) throw new Error(`${exe} is missing; run npm run app:build`)

const state = mkdtempSync(join(tmpdir(), 'icmed-app-smoke-'))
let worker, app, ws, other, token

async function logIn() {
  await type(ws, 'input[type=password]', password)
  await press(ws, 'Log in to Vasna')
  await waitFor(ws, 'Vasna Unit', 'VAS-0001')
}

// Presses "Search" and types into the new pop-up, then waits for a result.
async function searchFor(socket, text) {
  await press(socket, 'Search')
  await typeInField(socket, 'Name, patient code or mobile number', text)
  await until('search result', () => run(socket, `!!document.querySelector('[role=dialog] li')`))
}

async function openIn(socket, number, ...texts) {
  await searchFor(socket, number)
  await pressEnter(socket)
  return waitFor(socket, 'Back to patients', ...texts)
}

const openFile = (number, ...texts) => openIn(ws, number, ...texts)

const TODAY = "Today's visits"
const FILES = 'All case files'
const CURRENT_TAB = `document.querySelector('nav[aria-label=Lists] [aria-current=page]')?.textContent.trim()`
// What the caption of each tab has. The case file also has the words "Registered at", but no caption.
const CAPTIONS = { [TODAY]: '· visits at', [FILES]: 'Registered ' }

// The old table and caption stay until the answer, so this waits for the tab's own.
const listed = (socket, label) =>
  until(label, () =>
    run(socket, `${CURRENT_TAB} === ${JSON.stringify(label)} && !document.querySelector('.loading') &&
      !!document.querySelector('.caption')?.textContent.includes(${JSON.stringify(CAPTIONS[label])})`))

async function showTab(socket, label) {
  if ((await run(socket, CURRENT_TAB)) !== label) await press(socket, label)
  await listed(socket, label)
}

// Home comes back on the tab that was left.
async function back(socket) {
  await press(socket, 'Back to patients')
  await until('Home', () => run(socket, `!!${CURRENT_TAB}`))
}

async function backToList(socket, ...texts) {
  await back(socket)
  await showTab(socket, FILES)
  return waitFor(socket, ...texts)
}

// The cells of each row, and the row of one patient.
const ROWS = `[...document.querySelectorAll('tbody tr')].map((r) => [...r.cells].map((c) => c.textContent.trim()))`
const rowOf = (socket, code) =>
  until(`row of ${code}`, async () => (await run(socket, ROWS)).find((cells) => cells[1] === code))
const NAMES = `[...document.querySelectorAll('tbody td.name button')].map((b) => b.textContent.trim())`
const TIME = /^(1[0-2]|[1-9]):[0-5]\d [ap]m$/

async function setUp(socket, unit, name) {
  await waitFor(socket, 'Set up this PC', 'Unit ID')
  await type(socket, 'input:not([type=password])', unit)
  await type(socket, 'input[type=password]', password)
  await press(socket, 'Set up this PC')
  const text = await waitFor(socket, 'Save your recovery code')
  if (!text.match(CODE)) throw new Error('no recovery code in four groups of four')
  await run(socket, `document.querySelector('input[type=checkbox]').click()`)
  await press(socket, 'Finish setup')
  await waitFor(socket, `${name} Unit`, 'No visits today')
}

// Asks the window to close, as the X button does, and expects the process to end with nothing pressed.
async function closesByItself() {
  const exited = once(app, 'exit', { signal: AbortSignal.timeout(10_000) })
  execFileSync('taskkill', ['/PID', String(app.pid)], { stdio: 'ignore' })
  try {
    await exited
  } catch {
    throw new Error('the app was still running 10 s after it was asked to close')
  }
}

// The card, collapsed or not, of the first visit of VAS-0001, found by its text.
const CARD = `[...document.querySelectorAll('article')].find((a) => a.textContent.includes('${NOTE}'))`

async function editVisit(socket) {
  await run(socket, `${CARD}.querySelector('h3 button[aria-expanded=false]')?.click()`)
  await run(socket, `[...${CARD}.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Edit').click()`)
  await waitFor(socket, 'Done')
}

async function finishVisit(socket) {
  await press(socket, 'Done')
  await until('closed card', () => run(socket, `!document.querySelector('[role=textbox]')`))
}

// Presses "Sync Now" and waits for the header to say that the cycle ended with everything sent.
async function syncNow(socket) {
  await press(socket, 'Sync Now')
  await waitFor(socket, 'Synced ·')
}

// Starts the app again after it ended, and logs in offline.
async function reopen() {
  ws.close()
  ;({ app, ws } = await open())
  await waitFor(ws, 'Log in to Vasna')
  await logIn()
}

function rowsIn(path) {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    return Object.fromEntries(TABLES.map((table) => [table, db.prepare(`SELECT * FROM ${table} ORDER BY id`).all()]))
  } finally {
    db.close()
  }
}

const rowsOf = (id) => rowsIn(join(localAppData, id, 'clinic.db'))

// The first copy's backup of today, named with India's date.
const todaysBackup = () =>
  join(localAppData, DEV_ID, 'backups', `clinic-${new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10)}.db`)
const backedUp = (word) => existsSync(todaysBackup()) && rowsIn(todaysBackup()).visits.some((v) => v.complain?.includes(word))

// The stored complaint of that same visit.
const noteOf = (id) => rowsOf(id).visits.find((v) => v.complain?.includes(NOTE))?.complain ?? ''

// What the Worker holds, as a first pull gets it. A restarted Worker refuses the old token.
async function pulled() {
  const get = async (path, options) =>
    (await fetch(`${worker.url}${path}`, { ...options, signal: AbortSignal.timeout(5000) })).json()
  token ??= (
    await get('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'vasna', password }),
    })
  ).token
  return (await get('/sync/pull?since=0', { headers: { Authorization: `Bearer ${token}` } })).changes
}

// Waits, with nothing pressed, until the Worker holds exactly the rows of clinic.db, all marked as sent.
async function waitUntilSent() {
  let local, changes
  const same = async () => {
    local = rowsOf(DEV_ID)
    changes = await pulled()
    const rows = TABLES.flatMap((table) => local[table].map((row) => [table, row]))
    return (
      changes.length === rows.length &&
      rows.every(
        ([table, { sync_status, ...row }]) =>
          sync_status === 'synced' &&
          changes.some((c) => c.table === table && Object.entries(row).every(([name, value]) => c.row[name] === value)),
      )
    )
  }
  await until('same records on the Worker', same, 75_000).catch((cause) => {
    throw new Error(`not on the Worker: ${JSON.stringify({ local, changes })}`, { cause })
  })
}

try {
  step(`start a local Worker on port ${WORKER_PORT}`)
  worker = await startLocalWorker({ persistTo: state, port: WORKER_PORT })
  seedLocalLogin(password, state)
  seedLocalLogin(password, state, 'vadodara')

  // Move the development folders aside instead of deleting them, so the user's data survives.
  step('move the development data folders aside')
  for (const dir of dataDirs) if (existsSync(dir)) renameSync(dir, `${dir}.smoke-backup-${Date.now()}`)

  step('set up this PC in the window')
  ;({ app, ws } = await open())
  await setUp(ws, 'vasna', 'Vasna')

  step('register a patient and open the case file')
  await press(ws, 'New patient')
  await waitFor(ws, 'Save patient')
  await typeInField(ws, 'Name', 'Test Patient')
  await run(ws, `document.querySelector('input[type=radio][value=female]').click()`)
  await press(ws, 'Save patient')
  await waitFor(ws, 'VAS-0001', 'Test Patient')
  await backToList(ws, 'VAS-0001', 'Test Patient')

  step('be warned about the same name in the other order, and register anyway')
  await press(ws, 'New patient')
  await waitFor(ws, 'Save patient')
  await typeInField(ws, 'Name', 'Patient Test')
  await waitFor(ws, 'Possible existing patient', 'VAS-0001')
  await run(ws, `document.querySelector('input[type=radio][value=male]').click()`)
  await press(ws, 'Save patient')
  await waitFor(ws, 'VAS-0002', 'Patient Test')
  await backToList(ws, 'VAS-0002')

  step('open the case file from the list, and go back to the same patient')
  await press(ws, 'Test Patient')
  await waitFor(ws, 'Back to patients', 'No visits yet')
  // No press on the tab: it is kept.
  await back(ws)
  await listed(ws, FILES)
  await until('focus on the name', () => run(ws, `document.activeElement.textContent.trim() === 'Test Patient'`))

  step('sort All case files by name, open a file, and come back to the same tab, order and row')
  for (const direction of ['ascending', 'descending']) {
    await run(ws, `document.querySelector('th.name button').click()`)
    await until(`${direction} names`, () =>
      run(ws, `document.querySelector('th.name').getAttribute('aria-sort') === '${direction}'`))
  }
  const sorted = await run(ws, NAMES)
  if (sorted.join() !== 'Test Patient,Patient Test') throw new Error(`names from Z: ${JSON.stringify(sorted)}`)
  await press(ws, 'Patient Test')
  await waitFor(ws, 'Back to patients', 'No visits yet')
  await back(ws)
  await listed(ws, FILES)
  await until('focus on the name', () => run(ws, `document.activeElement.textContent.trim() === 'Patient Test'`))
  await expectFound(ws, 'order after Back', `[document.querySelector('th.name').getAttribute('aria-sort'), ${NAMES}]`, [
    'descending',
    sorted,
  ])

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

  step("see the patient on Today's visits, with a time")
  await back(ws)
  await showTab(ws, TODAY)
  const [time] = await rowOf(ws, 'VAS-0001')
  if (!TIME.test(time) || (await run(ws, ROWS)).length !== 1) {
    throw new Error(`today after one note: ${JSON.stringify(await run(ws, ROWS))}`)
  }
  await showTab(ws, FILES)

  step('format a note by key, button and paste')
  await waitFor(ws, 'Patient Test')
  await press(ws, 'Patient Test')
  await waitFor(ws, 'Back to patients', 'No visits yet')
  await press(ws, 'New visit')
  await waitFor(ws, 'Complain', 'Done')
  await run(ws, `${boxOf('Treatment')}.focus()`)
  await typeKeys(ws, 'rest ')
  for (const [letter, word] of [['b', 'bold'], ['i', 'slant'], ['u', 'under']]) {
    await pressCtrl(ws, letter)
    await typeKeys(ws, word)
    await pressCtrl(ws, letter)
    await typeKeys(ws, ' ')
  }
  await expectFound(ws, 'Ctrl+B, Ctrl+I and Ctrl+U', textsOf(boxOf('Treatment'), ['b', 'i', 'u']), [['bold'], ['slant'], ['under']])

  await pressEnter(ws)
  await typeKeys(ws, 'item')
  await click(ws, 'Bullet list')
  await typeKeys(ws, 'Z')
  await expectFound(ws, 'the Bullet list button', textsOf(boxOf('Treatment'), ['li']), [['itemZ']])

  // The caret in the middle of a wrapped line has to stay at the same character.
  await typeInBox(ws, 'Footnote', LONG)
  await run(ws, `getSelection().collapse(${boxOf('Footnote')}.firstChild, 400)`)
  await click(ws, 'Bullet list')
  await typeKeys(ws, 'Z')
  await expectFound(ws, 'a bullet on a wrapped line', textsOf(boxOf('Footnote'), ['li']), [[LONG_MARKED]])

  await run(ws, `(() => {
    const data = new DataTransfer()
    data.setData('text/html', ${JSON.stringify(WORD_HTML)})
    const box = ${boxOf('Complain')}
    box.focus()
    box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  })()`)
  await expectFound(ws, 'a paste from Word', textsOf(boxOf('Complain'), ['b', 'li', 'img', '[style]']), [
    ['strong'],
    ['first point', 'second point'],
    [],
    [],
  ])

  // Down past the bottom of the window, then back up with the arrow key.
  await run(ws, `${boxOf('Footnote')}.focus(); getSelection().selectAllChildren(${boxOf('Footnote')}); getSelection().collapseToEnd()`)
  for (let i = 0; i < 40; i++) await pressEnter(ws)
  await typeKeys(ws, 'end')
  await expectFound(ws, 'typing below the window', IN_VIEW, true)
  const up = { key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 }
  for (let i = 0; i < 42; i++) {
    await send(ws, 'Input.dispatchKeyEvent', { type: 'rawKeyDown', ...up })
    await send(ws, 'Input.dispatchKeyEvent', { type: 'keyUp', ...up })
  }
  await expectFound(ws, 'moving the caret back up', IN_VIEW, true)

  await waitFor(ws, 'Saved')
  await press(ws, 'Done')

  step("see the second patient above the first on Today's visits")
  await back(ws)
  await showTab(ws, TODAY)
  await until('VAS-0002 above VAS-0001', async () =>
    (await run(ws, ROWS)).map((cells) => cells[1]).join() === 'VAS-0002,VAS-0001')

  step('see both patients and their visits arrive on the Worker by themselves')
  await waitUntilSent()

  step('stop the app and the Worker, then start the app again')
  ws.close()
  await stop(app)
  await worker.stop()
  // Removed, so that only the next start can have written the one found below.
  await rm(todaysBackup(), { force: true })
  ;({ app, ws } = await open())
  await waitFor(ws, 'Log in to Vasna')
  // Nothing was closed and nobody has logged in.
  await until('a backup written at the start', () => backedUp(NOTE))

  step('a wrong password is refused offline')
  await type(ws, 'input[type=password]', `${password}x`)
  await press(ws, 'Log in to Vasna')
  await waitFor(ws, 'Wrong password')

  step('the right password opens Home offline')
  await logIn()
  await waitFor(ws, 'Test Patient')

  step('see the formatting again after the restart')
  await openFile('2', 'Patient Test', 'slant')
  await expectFound(ws, 'formatting after a restart', FORMATTED, FORMATTING)
  await backToList(ws, 'Test Patient')

  step('find the patient by code, with Enter and with a click')
  await openFile('1', 'Test Patient', NOTE)
  await backToList(ws, 'Test Patient')
  await searchFor(ws, '1')
  await run(ws, `document.querySelector('[role=dialog] li').click()`)
  await waitFor(ws, 'Back to patients', 'Test Patient', NOTE)

  step('go from one case file straight to another, and see nothing of the first')
  await openFile('2', 'Patient Test', 'slant')
  await expectFound(ws, 'the first patient on the second case file', `document.body.innerText.includes(${JSON.stringify(NOTE)})`, false)
  await openFile('1', 'Test Patient', NOTE)

  step('edit the patient offline, and see the new name on the case file and the list')
  await press(ws, 'Edit patient')
  await waitFor(ws, 'Save changes')
  await typeInField(ws, 'Name', 'Edited Patient')
  await press(ws, 'Save changes')
  await waitFor(ws, 'Back to patients', 'Edited Patient', 'VAS-0001')
  await backToList(ws, 'Edited Patient')

  step('see the last footnote, repeat the last treatment, undo it and date the visit back')
  await openFile('2', 'Patient Test', 'slant')
  const treatment = await run(ws, `[...document.querySelectorAll('article .label')]
    .find((l) => l.textContent.trim() === 'Treatment').nextElementSibling.innerHTML`)
  await press(ws, 'Edit')
  await waitFor(ws, 'Done')
  await typeInBox(ws, 'Footnote', FOOTNOTE)
  await press(ws, 'Done')
  // The card is read-only again, so the next press is not ignored.
  await waitFor(ws, 'Hide')
  await press(ws, 'New visit')
  await waitFor(ws, 'There is already a visit today')
  await press(ws, 'Add second visit')
  await waitFor(ws, 'Footnote from', FOOTNOTE)
  await typeInBox(ws, 'Treatment', NEW_LINE)
  await press(ws, 'Repeat last treatment')
  // The first line, the old formatting anywhere in the box, and whether the button can be pressed.
  const repeated = `((box) => [
    box.innerText.split('\\n')[0],
    ${textsOf('box', ['b', 'li'])},
    [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Repeat last treatment').disabled,
  ])(${boxOf('Treatment')})`
  await expectFound(ws, 'Repeat last treatment', repeated, [NEW_LINE, [['bold'], ['itemZ']], true])
  await pressCtrl(ws, 'z')
  await expectFound(ws, 'Ctrl+Z after Repeat', repeated, [NEW_LINE, [[], []], false])
  await run(ws, `(() => {
    const field = document.querySelector('input[type=date]')
    field.focus()
    field.value = '${PAST_DAY}'
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  await press(ws, 'Done')
  await waitFor(ws, 'Thursday, 15 January 2026')
  await expectFound(ws, 'the visit dated back is below the other',
    `[...document.querySelectorAll('article h3')].map((h) => h.textContent.includes('15 January 2026'))`, [false, true])
  await backToList(ws)

  step('force-close the app in the middle of a note')
  await openFile('1', 'Edited Patient', NOTE)
  await press(ws, 'New visit')
  await waitFor(ws, 'There is already a visit today')
  // The dialog has to cover the header and the patient bar, which are above the rest of the page.
  await expectFound(ws, 'the dialog over the header and the patient bar', `['header', '.patient-bar'].map((selector) => {
    const r = document.querySelector(selector).getBoundingClientRect()
    return !!document.elementFromPoint(r.x + 1, r.y + 1).closest('.backdrop')
  })`, [true, true])
  await press(ws, 'Add second visit')
  await waitFor(ws, 'Complain', 'Done')
  await run(ws, `${boxOf('Complain')}.focus()`)
  const words = []
  const from = Date.now()
  while (Date.now() < from + 4000) {
    const word = `word${String(words.length).padStart(3, '0')}`
    await send(ws, 'Input.insertText', { text: `${word} ` })
    words.push({ word, at: Date.now() })
    await sleep(Math.max(0, from + words.length * 100 - Date.now()))
  }
  const stoppedAt = Date.now()
  await stop(app)
  await reopen()
  const after = await openFile('1', NOTE, words[0].word)
  const lost = words.filter(({ word }) => !after.includes(word))
  console.log(`  lost the last ${lost.length} of ${words.length} words`)
  const overdue = lost.filter(({ at }) => stoppedAt - at > 2000)
  if (overdue.length) throw new Error(`lost words typed over 2 s before the stop: ${overdue.map((w) => w.word)}`)

  step('close the window in the middle of a note, keep it open once, then close anyway')
  await press(ws, 'Edit')
  await waitFor(ws, 'Done')
  await typeInBox(ws, 'Complain', 'closingword')
  await askToClose(app, ws)
  await press(ws, 'Keep open')
  await expectFound(ws, 'after Keep open', `[!!document.querySelector('[role=dialog]'), ${boxOf('Complain')}.textContent.includes('closingword')]`, [false, true])
  await askToClose(app, ws)
  await closeAnyway(app, ws)
  await reopen()
  await openFile('1', 'closingword')

  step('close the window on Home, where nothing is being written')
  await backToList(ws)
  await askToClose(app, ws)
  await closeAnyway(app, ws)
  await reopen()

  step('0. Vasna open, Worker stopped, changes unsent: the login screen closes without a question, and the header says why nothing is sent')
  ws.close()
  await stop(app)
  ;({ app, ws } = await open())
  await waitFor(ws, 'Log in to Vasna')
  await closesByItself()
  await reopen()
  const why = await until(
    '"Not syncing" or "Offline" in the header',
    () => run(ws, `['Not syncing — saved on this PC', 'Offline — Saving locally'].find((t) => document.querySelector('header')?.innerText.includes(t))`),
    75_000,
  )
  console.log(`  the header reads "${why}"`)

  step('1. Vasna open: the Worker returns, nothing is pressed, and every record reaches it')
  worker = await startLocalWorker({ persistTo: state, port: WORKER_PORT })
  token = undefined
  await waitWithin(75_000, ws, 'Synced ·')
  await waitUntilSent()
  // clinic.db: WAL mode, the edited name, two patients with one case file each and four visits.
  const db = new DatabaseSync(join(localAppData, DEV_ID, 'clinic.db'), { readOnly: true })
  const { journal_mode } = db.prepare('PRAGMA journal_mode').get()
  const patients = db.prepare('SELECT id, full_name, patient_code, clinic_id FROM patients ORDER BY patient_code').all()
  const caseFiles = db.prepare('SELECT id, patient_id FROM case_files').all()
  const visits = db
    .prepare('SELECT case_file_id, clinic_id, visit_date, complain, treatment, footnote FROM visits ORDER BY visit_date')
    .all()
  db.close()
  if (journal_mode !== 'wal') throw new Error(`journal_mode is ${journal_mode}`)
  const rows = patients.map((p) => `${p.full_name} ${p.patient_code} ${p.clinic_id}`).join()
  if (rows !== 'Edited Patient VAS-0001 vasna,Patient Test VAS-0002 vasna') {
    throw new Error(`unexpected patients: ${JSON.stringify(patients)}`)
  }
  const ids = (list) => list.sort().join()
  if (ids(caseFiles.map((c) => c.patient_id)) !== ids(patients.map((p) => p.id))) {
    throw new Error(`unexpected case files: ${JSON.stringify(caseFiles)}`)
  }
  const [file, formattedFile] = patients.map((p) => caseFiles.find((c) => c.patient_id === p.id))
  const summary = visits.map((v) => `${v.case_file_id} ${v.clinic_id}`).sort().join()
  const wanted = [file, file, formattedFile, formattedFile].map((f) => `${f.id} vasna`).sort().join()
  const note = visits.find((v) => v.case_file_id === file.id)
  // The first visit of the file still holds only what it had before the second was written.
  if (summary !== wanted || note.complain !== NOTE || note.treatment || note.footnote) throw new Error(`unexpected visits: ${JSON.stringify(visits)}`)
  // Ordered by date, so the visit dated back comes first.
  const [dated, formatted] = visits.filter((v) => v.case_file_id === formattedFile.id)
  const indiaDay = new Date(Date.parse(dated.visit_date) + 5.5 * 3_600_000).toISOString().slice(0, 10)
  if (indiaDay !== PAST_DAY || formatted.treatment !== treatment) {
    throw new Error(`after Repeat and a changed date: ${JSON.stringify({ dated, formatted })}`)
  }
  const tags = [formatted.complain, formatted.treatment, formatted.footnote].join('').match(/<[^>]*>/g) ?? []
  const refused = tags.filter((tag) => !ALLOWED.test(tag))
  if (!tags.length || refused.length) throw new Error(`stored formatting: found ${JSON.stringify(refused)} in ${JSON.stringify(formatted)}`)

  step('2. Vasna and Vadodara open: set up the second copy as vadodara, and see the formatted note there')
  other = await open(2)
  await setUp(other.ws, 'vadodara', 'Vadodara')
  await openIn(other.ws, 'VAS-2', 'Patient Test', 'slant')
  await expectFound(other.ws, 'formatting at the other unit', FORMATTED, FORMATTING)

  step('3. both open: an edit at Vadodara shows at Vasna only after Refresh')
  await openFile('1', NOTE)
  await backToList(other.ws)
  await openIn(other.ws, 'VAS-1', NOTE)
  await editVisit(other.ws)
  await typeInBox(other.ws, 'Complain', ' vadodaraword')
  await finishVisit(other.ws)
  await syncNow(other.ws)
  await syncNow(ws)
  await waitFor(ws, 'Changes from the other unit')
  await expectFound(ws, 'before Refresh', `document.body.innerText.includes('vadodaraword')`, false)
  await press(ws, 'Refresh')
  await waitFor(ws, 'vadodaraword')

  step('4. both open: a newer edit from Vadodara leaves the open box at Vasna alone, and the next words at Vasna win')
  await editVisit(ws)
  const opened = await run(ws, `${boxOf('Complain')}.innerHTML`)
  await editVisit(other.ws)
  await typeInBox(other.ws, 'Complain', ' secondword')
  await finishVisit(other.ws)
  await syncNow(other.ws)
  await syncNow(ws)
  await until('word from Vadodara in clinic.db at Vasna', () => noteOf(DEV_ID).includes('secondword'))
  await expectFound(ws, 'the open box after the sync', `${boxOf('Complain')}.innerHTML`, opened)
  await typeInBox(ws, 'Complain', ' vasnaword')
  await waitFor(ws, 'Saved')
  await syncNow(ws)
  await syncNow(other.ws)
  await until('text typed at Vasna in both databases', () => {
    const [mine, theirs] = [noteOf(DEV_ID), noteOf(DEV2_ID)]
    return mine === theirs && mine.includes('vasnaword') && !mine.includes('secondword')
  })

  step('5. both open: press Done at Vasna and close it at once; it sends the last word and ends by itself')
  await typeInBox(ws, 'Complain', ' lastword')
  await press(ws, 'Done')
  await closesByItself()
  if (!(await pulled()).some((c) => c.row.complain?.includes('lastword'))) throw new Error('the Worker does not have the last word')
  if (!backedUp('lastword')) throw new Error(`${todaysBackup()} does not have the last word`)

  step('6. Vasna started again beside Vadodara: both databases hold the same rows, all sent')
  await reopen()
  await waitWithin(75_000, ws, 'Synced ·')
  await syncNow(other.ws)
  await until('equal databases', () => {
    const mine = rowsOf(DEV_ID)
    return (
      JSON.stringify(mine) === JSON.stringify(rowsOf(DEV2_ID)) &&
      TABLES.every((table) => mine[table].every((row) => row.sync_status === 'synced')) &&
      noteOf(DEV_ID).includes('lastword')
    )
  })

  step("7. both open: a Vasna patient seen today at Vadodara is under Vadodara in Today's visits, and under Vasna in All case files")
  await openIn(other.ws, 'VAS-2', 'Patient Test', 'slant')
  await press(other.ws, 'New visit')
  await waitFor(other.ws, 'Complain', 'Done')
  await typeInBox(other.ws, 'Treatment', VADODARA_TREATMENT)
  await finishVisit(other.ws)
  await syncNow(other.ws)
  await back(other.ws)
  await showTab(other.ws, TODAY)
  await rowOf(other.ws, 'VAS-0002')
  await showTab(other.ws, FILES)
  await waitFor(other.ws, 'Registered at Vadodara', 'No patients yet')
  await run(other.ws, `document.querySelector('input[type=radio][value=vasna]').click()`)
  await waitFor(other.ws, 'Registered at Vasna')
  await rowOf(other.ws, 'VAS-0002')

  await syncNow(ws)
  await showTab(ws, TODAY)
  await run(ws, `document.querySelector('input[type=radio][value=all]').click()`)
  await waitFor(ws, 'visits at both units')
  const seen = await until('both units in the row of VAS-0002', async () => {
    const cells = await rowOf(ws, 'VAS-0002')
    return cells[5] === 'Vasna, Vadodara' && cells
  })
  if (!seen[6].startsWith(VADODARA_TREATMENT.slice(0, 40))) throw new Error(`treatment: ${JSON.stringify(seen)}`)

  // Last, because these write visits that the steps above would count. The keys are sent by script:
  // what WebView2 does with a real press is in docs/windows-checklist.md.
  const dialogOpen = `!!document.querySelector('[role=dialog]')`

  step('8. Ctrl+N on Home opens New patient; Ctrl+S saves nothing without a name; Ctrl+N keeps the typed one')
  await pressCtrl(ws, 'n')
  await waitFor(ws, 'Save patient')
  await pressCtrl(ws, 's')
  await waitFor(ws, 'Enter the name.')
  await typeInField(ws, 'Name', 'Unsaved Person')
  await pressCtrl(ws, 'n')
  await expectFound(ws, 'Ctrl+N on New patient', `[document.activeElement.value, ${dialogOpen}]`, ['Unsaved Person', false])
  await press(ws, 'Back to patients')
  await waitFor(ws, 'Discard what you typed?')
  await press(ws, 'Discard')
  await until('Home', () => run(ws, `!!${CURRENT_TAB}`))

  step('9. Ctrl+K and Escape leave the caret in the note, Ctrl+S says Saved, and the last word stays with its patient')
  await openFile('1', NOTE)
  await pressCtrl(ws, 'n')
  await waitFor(ws, 'There is already a visit today')
  await press(ws, 'Add second visit')
  await waitFor(ws, 'Complain', 'Done')
  await typeKeys(ws, 'abef')
  const left = { key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 }
  for (let i = 0; i < 2; i++) {
    await send(ws, 'Input.dispatchKeyEvent', { type: 'rawKeyDown', ...left })
    await send(ws, 'Input.dispatchKeyEvent', { type: 'keyUp', ...left })
  }
  await pressCtrl(ws, 'k')
  await until('search pop-up', () => run(ws, dialogOpen))
  const escape = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }
  await send(ws, 'Input.dispatchKeyEvent', { type: 'rawKeyDown', ...escape })
  await send(ws, 'Input.dispatchKeyEvent', { type: 'keyUp', ...escape })
  await until('closed pop-up', async () => !(await run(ws, dialogOpen)))
  await typeKeys(ws, 'cd')
  await expectFound(ws, 'typing after Escape', `${boxOf('Complain')}.textContent`, 'abcdef')
  await pressCtrl(ws, 's')
  // Only Ctrl+S fills this line; the automatic saves stay silent.
  await until('Saved from Ctrl+S', () => run(ws, `document.querySelector('article [role=status]')?.textContent === 'Saved'`))
  await expectFound(ws, 'after Ctrl+S', `[${dialogOpen}, document.activeElement === ${boxOf('Complain')}]`, [false, true])
  await typeKeys(ws, ' leavingword')
  await pressCtrl(ws, 'k')
  await typeInField(ws, 'Name, patient code or mobile number', '2')
  await until('search result', () => run(ws, `!!document.querySelector('[role=dialog] li')`))
  await pressEnter(ws)
  await waitFor(ws, 'Back to patients', 'Patient Test', 'slant')
  await until('the last word under the first patient', () => {
    const { patients, case_files, visits } = rowsOf(DEV_ID)
    const holders = visits
      .filter((v) => v.complain?.includes('leavingword'))
      .map((v) => patients.find((p) => p.id === case_files.find((c) => c.id === v.case_file_id).patient_id).patient_code)
    return holders.join() === 'VAS-0001'
  })

  step("10. Ctrl+N in a case file asks about today's visit, and the app still has one window")
  await pressCtrl(ws, 'n')
  await waitFor(ws, 'There is already a visit today')
  await press(ws, "Don't open a visit")
  const targets = await (await fetch(`http://${new URL(ws.url).host}/json/list`, { signal: AbortSignal.timeout(2000) })).json()
  const pages = targets.filter((target) => target.type === 'page')
  if (pages.length !== 1) throw new Error(`windows: ${JSON.stringify(pages.map((page) => page.url))}`)

  step('11. both open: a visit deleted at Vasna is in Trash at Vadodara, and restored there it is back at both')
  const inCard = (label) => `[...${CARD}.querySelectorAll('button')].find((b) => b.textContent.trim() === '${label}')`
  await openFile('1', NOTE)
  await run(ws, `${CARD}.querySelector('h3 button[aria-expanded=false]')?.click()`)
  await run(ws, `${inCard('Delete')}.click()`)
  await waitFor(ws, 'Delete this visit?')
  await run(ws, `[...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent.trim() === 'Delete').click()`)
  await until('the card gone', () => run(ws, `!${CARD} && !${dialogOpen}`))
  await syncNow(ws)
  await syncNow(other.ws)
  await openIn(other.ws, 'VAS-1')
  await until('the other visits', () => run(other.ws, `!!document.querySelector('article')`))
  await expectFound(other.ws, 'the deleted visit at the other unit', `!!${CARD}`, false)
  await press(other.ws, 'Trash')
  await waitFor(other.ws, 'Visit of', 'Edited Patient')
  await press(other.ws, 'Restore')
  await waitFor(other.ws, 'Restored the visit of')
  await syncNow(other.ws)
  await syncNow(ws)
  await until('the same live rows in both databases', () => {
    const mine = rowsOf(DEV_ID)
    return (
      JSON.stringify(mine) === JSON.stringify(rowsOf(DEV2_ID)) &&
      TABLES.every((table) => mine[table].every((row) => row.deleted_at === null && row.sync_status === 'synced'))
    )
  })
  await waitFor(ws, 'Changes from the other unit')
  await press(ws, 'Refresh')
  await waitFor(ws, NOTE)
} finally {
  step('stop both apps and the Worker')
  ws?.close()
  await stop(app)
  other?.ws.close()
  await stop(other?.app)
  await worker?.stop()
  // Windows can hold the database files for a moment after the processes end.
  await rm(state, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => console.error(`left behind: ${state}`))
}
console.log('app smoke passed')
