// Sets up and logs in through the real app window, against a Worker on this PC.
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
// The address built into debug builds.
const WORKER_PORT = 8787
const CODE = /\b[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}\b/g
const exe = resolve(import.meta.dirname, '../target/debug/icmed.exe')
const localAppData = process.env.LOCALAPPDATA ?? ''
const dataDir = join(localAppData, DEV_ID)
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

async function waitFor(ws, ...texts) {
  const deadline = Date.now() + 30_000
  let text = ''
  while (Date.now() < deadline) {
    text = (await run(ws, 'document.body?.innerText')) ?? ''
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

async function logIn() {
  await type(ws, 'input[type=password]', password)
  await press(ws, 'Log in to Vasna')
  await waitFor(ws, 'Vasna Unit', 'VAS-0001')
}

async function openFile(number, ...texts) {
  await typeInField(ws, 'Find by patient code', number)
  await press(ws, 'Open file')
  return waitFor(ws, 'Back to patients', ...texts)
}

// Starts the app again after it ended, and logs in offline.
async function reopen() {
  ws.close()
  ;({ app, ws } = await open())
  await waitFor(ws, 'Log in to Vasna')
  await logIn()
}

// Waits, with nothing pressed, until the Worker holds every row of clinic.db with the same text.
async function waitUntilSent() {
  const get = async (path, options) =>
    (await fetch(`${worker.url}${path}`, { ...options, signal: AbortSignal.timeout(5000) })).json()
  const { token } = await get('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'vasna', password }),
  })
  const deadline = Date.now() + 75_000
  let local, changes
  while (Date.now() < deadline) {
    const db = new DatabaseSync(join(dataDir, 'clinic.db'), { readOnly: true })
    local = ['patients', 'case_files', 'visits'].map((table) => [table, db.prepare(`SELECT * FROM ${table}`).all()])
    db.close()
    ;({ changes } = await get('/sync/pull?since=0', { headers: { Authorization: `Bearer ${token}` } }))
    const sent = local.every(([table, rows]) =>
      rows.length === 2 &&
      rows.every(({ sync_status, ...row }) =>
        sync_status === 'synced' &&
        changes.some((c) => c.table === table && Object.entries(row).every(([name, value]) => c.row[name] === value))))
    if (sent) return
    await sleep(1000)
  }
  throw new Error(`not on the Worker after 75 s: ${JSON.stringify({ local, changes })}`)
}

try {
  step(`start a local Worker on port ${WORKER_PORT}`)
  worker = await startLocalWorker({ persistTo: state, port: WORKER_PORT })
  seedLocalLogin(password, state)

  // Move the development folder aside instead of deleting it, so the user's data survives.
  step('move the development data folder aside')
  if (existsSync(dataDir)) renameSync(dataDir, `${dataDir}.smoke-backup-${Date.now()}`)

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

  step('format a note by key, button and paste')
  await press(ws, 'Back to patients')
  await waitFor(ws, 'Recent patients', 'Patient Test')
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
  await press(ws, 'Back to patients')
  await waitFor(ws, 'Recent patients')

  step('see both patients and their visits arrive on the Worker by themselves')
  await waitUntilSent()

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
  await logIn()
  await waitFor(ws, 'Test Patient')

  step('see the formatting again after the restart')
  await openFile('2', 'Patient Test', 'slant')
  await expectFound(ws, 'formatting after a restart', textsOf('document.querySelector("article")', ['.rich-text b', '.rich-text i', '.rich-text u', '.rich-text li']), [
    ['strong', 'bold'],
    ['slant'],
    ['under'],
    ['first point', 'second point', 'itemZ', LONG_MARKED],
  ])
  await press(ws, 'Back to patients')
  await waitFor(ws, 'Recent patients', 'Test Patient')

  step('find the patient by code, with the button and with Enter')
  await openFile('1', 'Test Patient', NOTE)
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
  await press(ws, 'Back to patients')
  await waitFor(ws, 'Recent patients')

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
  await press(ws, 'Back to patients')
  await waitFor(ws, 'Recent patients')
  await askToClose(app, ws)
  await closeAnyway(app, ws)
  await reopen()

  step('check clinic.db: WAL mode, the edited name, two patients with one case file each, four visits and what is unsent')
  const db = new DatabaseSync(join(dataDir, 'clinic.db'), { readOnly: true })
  const { journal_mode } = db.prepare('PRAGMA journal_mode').get()
  const patients = db.prepare('SELECT id, full_name, patient_code, clinic_id, sync_status FROM patients ORDER BY patient_code').all()
  const caseFiles = db.prepare('SELECT id, patient_id, sync_status FROM case_files').all()
  const visits = db
    .prepare('SELECT case_file_id, clinic_id, sync_status, visit_date, complain, treatment, footnote FROM visits ORDER BY visit_date')
    .all()
  db.close()
  if (journal_mode !== 'wal') throw new Error(`journal_mode is ${journal_mode}`)
  const rows = patients.map((p) => `${p.full_name} ${p.patient_code} ${p.clinic_id} ${p.sync_status}`).join()
  if (rows !== 'Edited Patient VAS-0001 vasna pending,Patient Test VAS-0002 vasna synced') {
    throw new Error(`unexpected patients: ${JSON.stringify(patients)}`)
  }
  const ids = (list) => list.sort().join()
  if (ids(caseFiles.map((c) => c.patient_id)) !== ids(patients.map((p) => p.id)) || caseFiles.some((c) => c.sync_status !== 'synced')) {
    throw new Error(`unexpected case files: ${JSON.stringify(caseFiles)}`)
  }
  const [file, formattedFile] = patients.map((p) => caseFiles.find((c) => c.patient_id === p.id))
  const summary = visits.map((v) => `${v.case_file_id} ${v.clinic_id} ${v.sync_status}`).sort().join()
  // What was written after the Worker stopped is unsent. The first visit of the first file was not touched again.
  const wanted = [`${file.id} vasna synced`, ...[file, formattedFile, formattedFile].map((f) => `${f.id} vasna pending`)].sort().join()
  const note = visits.find((v) => v.case_file_id === file.id)
  // The first visit of the file still holds only what it had before the second was written.
  if (summary !== wanted || note.sync_status !== 'synced' || note.complain !== NOTE || note.treatment || note.footnote) throw new Error(`unexpected visits: ${JSON.stringify(visits)}`)
  // Ordered by date, so the visit dated back comes first.
  const [dated, formatted] = visits.filter((v) => v.case_file_id === formattedFile.id)
  const indiaDay = new Date(Date.parse(dated.visit_date) + 5.5 * 3_600_000).toISOString().slice(0, 10)
  if (indiaDay !== PAST_DAY || formatted.treatment !== treatment) {
    throw new Error(`after Repeat and a changed date: ${JSON.stringify({ dated, formatted })}`)
  }
  const tags = [formatted.complain, formatted.treatment, formatted.footnote].join('').match(/<[^>]*>/g) ?? []
  const refused = tags.filter((tag) => !ALLOWED.test(tag))
  if (!tags.length || refused.length) throw new Error(`stored formatting: found ${JSON.stringify(refused)} in ${JSON.stringify(formatted)}`)
} finally {
  step('stop the app and the Worker')
  ws?.close()
  await stop(app)
  await worker?.stop()
  // Windows can hold the database files for a moment after the processes end.
  await rm(state, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => console.error(`left behind: ${state}`))
}
console.log('app smoke passed')
