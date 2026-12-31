import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { moveAside, putBack } from './aside.mjs'
import { checkTarget } from './smoke.mjs'

const staging = (url) => () => checkTarget({ local: false, staging: true, url })

test('only an https staging host or a local run is accepted', () => {
  assert.doesNotThrow(staging('https://icmed-api-staging.example.workers.dev'))
  assert.doesNotThrow(() => checkTarget({ local: true, staging: false }))
  for (const url of [
    undefined,
    'not a url',
    'https://icmed-api.example.workers.dev',
    'https://icmed-api-staging-2.example.workers.dev',
    'https://x.icmed-api-staging.example.workers.dev',
    'https://icmed-api-staging@icmed-api.example.workers.dev',
    'http://icmed-api-staging.example.workers.dev',
    'https://icmed-api-staging.example.com',
  ]) {
    assert.throws(staging(url), /--staging needs/, String(url))
  }
  assert.throws(() => checkTarget({ local: true, staging: false, url: 'https://icmed-api.example.workers.dev' }))
  assert.throws(() => checkTarget({ local: true, staging: true }))
  assert.throws(() => checkTarget({ local: false, staging: false }))
})

test('the app smoke test puts the development data folders back', async () => {
  const root = mkdtempSync(join(tmpdir(), 'icmed-aside-'))
  try {
    const dirs = ['mine', 'none'].map((name) => join(root, name))
    mkdirSync(dirs[0])
    writeFileSync(join(dirs[0], 'kept'), '')
    const moved = []
    moveAside(dirs, moved)
    assert.ok(!existsSync(dirs[0]))
    for (const dir of dirs) {
      mkdirSync(dir)
      writeFileSync(join(dir, 'made-by-the-run'), '')
    }
    await putBack(moved)
    assert.deepEqual(readdirSync(root), ['mine'])
    assert.deepEqual(readdirSync(dirs[0]), ['kept'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
