import { enableAutoUnmount, mount } from '@vue/test-utils'
import { h } from 'vue'
import { afterEach, describe, expect, test } from 'vitest'
import { adapterKey } from '../adapters/DataAdapter'
import { MemoryAdapter } from '../adapters/memory'
import { createAppRouter } from '../router'
import AppDialog from './AppDialog.vue'
import AppHeader from './AppHeader.vue'
import EmptyState from './EmptyState.vue'
import NoticeBanner from './NoticeBanner.vue'
import TextField from './TextField.vue'

enableAutoUnmount(afterEach)
afterEach(() => {
  document.body.innerHTML = ''
})

test('AppHeader shows each unit name with the same class', () => {
  const names = (['vasna', 'vadodara'] as const).map((clinicId) => {
    const unit = mount(AppHeader, {
      props: { clinicId },
      global: { plugins: [createAppRouter()], provide: { [adapterKey as symbol]: new MemoryAdapter() } },
    }).get('header > *')
    return [unit.text(), unit.attributes('class')]
  })
  expect(names).toEqual([
    ['Vasna Unit', 'unit'],
    ['Vadodara Unit', 'unit'],
  ])
})

describe('AppDialog', () => {
  function open(slot = () => [h('input'), h('button', 'Cancel')]) {
    const opener = document.body.appendChild(document.createElement('button'))
    opener.focus()
    const dialog = mount(AppDialog, { props: { title: 'Reset this PC?' }, slots: { default: slot }, attachTo: document.body })
    return { dialog, opener }
  }

  function press(key: string, shiftKey = false) {
    const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true })
    ;(document.activeElement ?? document.body).dispatchEvent(event)
    return event
  }

  test('is a modal dialog labelled by its title', () => {
    const box = open().dialog.get('[role="dialog"]')
    expect(box.attributes('aria-modal')).toBe('true')
    expect(box.get(`[id="${box.attributes('aria-labelledby')}"]`).text()).toBe('Reset this PC?')
  })

  test('top aligns it at the top, and without it nothing changes', () => {
    const classes = (top?: boolean) =>
      mount(AppDialog, { props: { title: 'Find a patient', top } }).get('[role="dialog"]').classes()
    expect(classes()).toEqual(['dialog'])
    expect(classes(true)).toEqual(['dialog', 'top'])
  })

  test('focuses inside and keeps Tab inside', () => {
    const { dialog } = open()
    const input = dialog.get('input').element
    const cancel = dialog.get('button').element
    expect(document.activeElement).toBe(input)
    expect(press('Tab', true).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(cancel)
    expect(press('Tab').defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(input)
    // Between two inner controls the browser moves focus itself.
    expect(press('Tab').defaultPrevented).toBe(false)
  })

  test('brings Tab back after focus was lost, as when a focused control is disabled', () => {
    const { dialog } = open()
    ;(document.activeElement as HTMLElement).blur()
    press('Tab')
    expect(document.activeElement).toBe(dialog.get('input').element)
  })

  test('Esc emits close, a backdrop click does not', async () => {
    const { dialog } = open()
    const backdrop = dialog.get('.backdrop')
    const mousedown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    backdrop.element.dispatchEvent(mousedown)
    await backdrop.trigger('click')
    expect(mousedown.defaultPrevented).toBe(true)
    expect(dialog.emitted('close')).toBeUndefined()
    press('Escape')
    expect(dialog.emitted('close')).toHaveLength(1)
  })

  test('returns focus to the opener, also when a field took focus itself', () => {
    const { dialog, opener } = open(() => [h(TextField, { label: 'Password', autofocus: true })])
    expect(document.activeElement).toBe(dialog.get('input').element)
    dialog.unmount()
    expect(document.activeElement).toBe(opener)
  })

  test('gives the caret in a note back, also after it took the selection', () => {
    const note = document.body.appendChild(document.createElement('div'))
    note.setAttribute('contenteditable', 'true')
    note.tabIndex = 0
    note.textContent = 'mild cough'
    note.focus()
    getSelection()!.collapse(note.firstChild, 4)
    const dialog = mount(AppDialog, {
      props: { title: 'Nothing to print' },
      slots: { default: () => h('button', 'Close') },
      attachTo: document.body,
    })
    getSelection()!.removeAllRanges()
    dialog.unmount()
    expect(document.activeElement).toBe(note)
    expect([getSelection()!.anchorNode, getSelection()!.anchorOffset]).toEqual([note.firstChild, 4])
  })

  test('only the upper of two dialogs gets Escape and Tab, and the lower one again once it is alone', () => {
    const lower = open(() => [h('button', 'Lower')]).dialog
    const lowerButton = lower.get('button').element
    const upper = open(() => [h('button', 'Upper')]).dialog
    const upperButton = upper.get('button').element
    upperButton.focus()
    press('Tab')
    expect(document.activeElement).toBe(upperButton)
    press('Escape')
    expect(upper.emitted('close')).toHaveLength(1)
    expect(lower.emitted('close')).toBeUndefined()
    upper.unmount()
    lowerButton.focus()
    press('Escape')
    expect(lower.emitted('close')).toHaveLength(1)
  })

  test('when the lower dialog goes first, focus stays in the upper one', () => {
    const { dialog: lower } = open(() => [h('button', 'Lower')])
    const upper = open(() => [h('button', 'Upper')]).dialog
    upper.get('button').element.focus()
    lower.unmount()
    expect(document.activeElement).toBe(upper.get('button').element)
    press('Escape')
    expect(upper.emitted('close')).toHaveLength(1)
  })
})

test('NoticeBanner is a status with no dismiss control', () => {
  const banner = mount(NoticeBanner, { slots: { default: 'Opened with the recovery code.' } })
  expect(banner.attributes('role')).toBe('status')
  expect(banner.text()).toBe('Opened with the recovery code.')
  expect(banner.find('button').exists()).toBe(false)
})

test('EmptyState shows its heading and body', () => {
  const empty = mount(EmptyState, { props: { heading: 'No visits today', body: 'Visits will be listed here.' } })
  expect(empty.get('h2').text()).toBe('No visits today')
  expect(empty.get('p').text()).toBe('Visits will be listed here.')
})
