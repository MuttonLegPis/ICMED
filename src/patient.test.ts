import { mount } from '@vue/test-utils'
import { afterEach, expect, test, vi } from 'vitest'
import type { Patient } from './adapters/DataAdapter'
import PatientDetails from './components/PatientDetails.vue'
import { ageText, currentAge, GENDER_LABELS } from './patient'

afterEach(() => {
  vi.useRealTimers()
})

const patient = (changes: Partial<Patient> = {}): Patient => ({
  id: 'p1',
  clinicId: 'vasna',
  patientCode: 'VAS-0012',
  fullName: 'Asha Patel',
  gender: 'male',
  age: 40,
  ageRecordedOn: '2026-12-28',
  phone: '9876543210',
  address: null,
  openedDate: '2026-12-28',
  duplicateCode: false,
  ...changes,
})

test.each([
  [40, '2026-12-28', '2026-12-28', '40 yrs'],
  [40, '2026-12-28', '2027-12-27', '40 yrs'],
  [40, '2026-12-28', '2027-12-28', '~41 yrs'],
  [40, '2026-12-28', '2028-12-28', '~42 yrs'],
  [0, '2026-12-28', '2026-12-28', '0 yrs'],
  [0, '2026-12-28', '2027-12-28', '~1 yr'],
  [1, '2026-12-28', '2026-12-28', '1 yr'],
  [null, null, '2026-12-28', ''],
  [40, '2028-02-29', '2029-02-28', '40 yrs'],
  [40, '2028-02-29', '2029-03-01', '~41 yrs'],
  [40, '2030-01-01', '2026-12-28', '40 yrs'],
  [40, null, '2030-01-01', '40 yrs'],
])('age %s recorded on %s reads on %s as "%s"', (age, ageRecordedOn, today, text) => {
  expect(ageText(patient({ age, ageRecordedOn }), today)).toBe(text)
})

test('an age is approximate only once a full year has passed', () => {
  expect(currentAge(40, '2026-12-28', '2027-12-27')).toEqual({ years: 40, approx: false })
  expect(currentAge(40, '2026-12-28', '2027-12-28')).toEqual({ years: 41, approx: true })
  expect(currentAge(null, null, '2027-12-28')).toBeNull()
})

test('genders read as words', () => {
  expect(GENDER_LABELS).toEqual({ male: 'Male', female: 'Female', other: 'Other' })
})

test.each<[Partial<Patient>, string]>([
  [{}, 'VAS-0012 · ~42 yrs · Male · 9876543210'],
  [{ age: null, ageRecordedOn: null, phone: null }, 'VAS-0012 · Male'],
  [{ patientCode: null }, '~42 yrs · Male · 9876543210'],
  [{ gender: 'unknown' }, 'VAS-0012 · ~42 yrs · unknown · 9876543210'],
  [{ gender: 'constructor' }, 'VAS-0012 · ~42 yrs · constructor · 9876543210'],
  [{ duplicateCode: true }, 'VAS-0012 Duplicate code · ~42 yrs · Male · 9876543210'],
])('the details line of %o', (changes, line) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2028-12-28T06:00:00Z'))
  expect(mount(PatientDetails, { props: { patient: patient(changes) } }).text()).toBe(line)
})
