import { enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, test, vi } from 'vitest'
import AppButton from './AppButton.vue'
import AuthCard from './AuthCard.vue'
import PasswordField from './PasswordField.vue'
import TextField from './TextField.vue'

enableAutoUnmount(afterEach)

const attachTo = () => document.body

describe('TextField', () => {
  test('links its label to the input and reports typing', async () => {
    const field = mount(TextField, { props: { label: 'Unit ID', modelValue: '' } })
    const input = field.get('input')
    expect(field.get('label').attributes('for')).toBe(input.attributes('id'))
    expect(input.attributes('aria-invalid')).toBeUndefined()
    expect(input.attributes('aria-describedby')).toBeUndefined()
    await input.setValue('vasna')
    expect(field.emitted('update:modelValue')).toEqual([['vasna']])
  })

  test('an error sets aria-invalid and aria-describedby and shows the text', () => {
    const field = mount(TextField, { props: { label: 'Unit ID', error: 'Enter the unit ID.' } })
    const input = field.get('input')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(field.get(`[id="${input.attributes('aria-describedby')}"]`).text()).toBe('Enter the unit ID.')
  })

  test('passes attributes to the input and can be focused', () => {
    const field = mount(TextField, { props: { label: 'Unit ID' }, attrs: { name: 'unit' }, attachTo: attachTo() })
    const input = field.get('input')
    expect(input.attributes('name')).toBe('unit')
    field.vm.focus()
    expect(document.activeElement).toBe(input.element)
  })

  test('autofocus focuses the input when it appears', () => {
    const field = mount(TextField, { props: { label: 'Unit ID', autofocus: true }, attachTo: attachTo() })
    expect(document.activeElement).toBe(field.get('input').element)
  })

  test('multiline is a 3-row textarea with the same label, error, helper, attributes and focus', async () => {
    const field = mount(TextField, {
      props: { label: 'Address', multiline: true, error: 'Too long.', helper: 'Optional.', modelValue: 'a\nb' },
      attrs: { maxlength: '1000' },
      attachTo: attachTo(),
    })
    const area = field.get('textarea')
    expect(field.find('input').exists()).toBe(false)
    expect(area.attributes('rows')).toBe('3')
    expect(area.attributes('maxlength')).toBe('1000')
    expect(area.element.value).toBe('a\nb')
    expect(field.get('label').attributes('for')).toBe(area.attributes('id'))
    expect(area.attributes('aria-invalid')).toBe('true')
    expect(area.attributes('aria-describedby')?.split(' ')).toHaveLength(2)
    await area.setValue('c')
    expect(field.emitted('update:modelValue')).toEqual([['c']])
    field.vm.focus()
    expect(document.activeElement).toBe(area.element)
    await field.setProps({ disabled: true })
    expect(area.element.disabled).toBe(true)
  })
})

describe('PasswordField', () => {
  test('hides the text again once the field is cleared', async () => {
    const field = mount(PasswordField, { props: { label: 'Password', modelValue: 'typed' } })
    await field.find('button').trigger('click')
    await field.setProps({ modelValue: '' })
    expect(field.find('input').attributes('type')).toBe('password')
  })

  test('starts hidden, and Show reveals the text and reads Hide', async () => {
    const field = mount(PasswordField, { props: { label: 'Password', modelValue: 'secret' } })
    const input = field.get('input')
    const toggle = field.get('button')
    expect(input.attributes('type')).toBe('password')
    expect(toggle.attributes('type')).toBe('button')
    expect(toggle.text()).toBe('Show')
    await toggle.trigger('click')
    expect(input.attributes('type')).toBe('text')
    expect(input.element.value).toBe('secret')
    expect(toggle.text()).toBe('Hide')
    await input.setValue('other')
    expect(field.emitted('update:modelValue')).toEqual([['other']])
  })

  test('says when Caps Lock is on, next to any error', async () => {
    const field = mount(PasswordField, { props: { label: 'Password', error: 'Wrong password. Try again.' } })
    const input = field.get('input')
    expect(field.text()).not.toContain('Caps Lock is on')
    await input.trigger('keydown', { key: 'A', modifierCapsLock: true })
    expect(field.text()).toContain('Caps Lock is on')
    expect(field.text()).toContain('Wrong password. Try again.')
    expect(input.attributes('aria-describedby')?.split(' ')).toHaveLength(2)
    await input.trigger('keyup', { key: 'CapsLock', modifierCapsLock: false })
    expect(field.text()).not.toContain('Caps Lock is on')
  })

  test('can be focused and disabled', async () => {
    const field = mount(PasswordField, { props: { label: 'Password' }, attachTo: attachTo() })
    field.vm.focus()
    expect(document.activeElement).toBe(field.get('input').element)
    await field.setProps({ disabled: true })
    await nextTick()
    expect(field.get('input').element.disabled).toBe(true)
    expect(field.get('button').element.disabled).toBe(true)
  })
})

describe('AppButton', () => {
  test.each(['primary', 'secondary', 'destructive', 'link'] as const)('has a %s variant', (variant) => {
    const button = mount(AppButton, { props: { variant }, slots: { default: 'Go' } })
    expect(button.classes()).toContain(variant)
    expect(button.attributes('type')).toBe('button')
    expect(button.text()).toBe('Go')
  })

  test('a disabled button emits nothing', async () => {
    const onClick = vi.fn()
    const button = mount(AppButton, { props: { disabled: true }, attrs: { onClick } })
    await button.trigger('click')
    expect(onClick).not.toHaveBeenCalled()
    await button.setProps({ disabled: false })
    await button.trigger('click')
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

test('AuthCard shows its content', () => {
  expect(mount(AuthCard, { slots: { default: 'Body' } }).text()).toBe('Body')
})
