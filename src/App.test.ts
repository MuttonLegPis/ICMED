import { clearMocks, mockIPC } from '@tauri-apps/api/mocks'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, test } from 'vitest'
import App from './App.vue'

afterEach(() => {
  clearMocks()
  // clearMocks leaves the object behind, and App.vue tests for it.
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__')
})

function mockSession(kind: string) {
  mockIPC((cmd) => {
    if (cmd !== 'get_session') throw new Error(`unexpected command ${cmd}`)
    return { kind }
  })
}

async function mountApp() {
  const app = mount(App)
  await flushPromises()
  return app
}

test.each([
  ['setup_required', 'Set up this PC'],
  ['startup_error', 'icmed could not open its records'],
])('session kind %s shows its heading', async (kind, heading) => {
  mockSession(kind)
  expect((await mountApp()).get('h1').text()).toBe(heading)
})

test('a failed call shows the start-up error', async () => {
  mockIPC(() => {
    throw new Error('boom')
  })
  expect((await mountApp()).get('h1').text()).toBe('icmed could not open its records')
})

test('a plain browser stays empty', async () => {
  const app = await mountApp()
  expect(app.get('main').text()).toBe('')
})
