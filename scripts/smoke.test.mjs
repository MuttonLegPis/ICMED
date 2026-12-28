import assert from 'node:assert/strict'
import { test } from 'node:test'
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
  ]) {
    assert.throws(staging(url), /--staging needs/, String(url))
  }
  assert.throws(() => checkTarget({ local: true, staging: false, url: 'https://icmed-api.example.workers.dev' }))
  assert.throws(() => checkTarget({ local: true, staging: true }))
  assert.throws(() => checkTarget({ local: false, staging: false }))
})
