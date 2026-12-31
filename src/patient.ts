import type { Patient } from './adapters/DataAdapter'
import { istToday } from './ist-date'

export const GENDER_LABELS: Record<string, string> = { male: 'Male', female: 'Female', other: 'Other' }

/** A value from a synced row that is none of the three is shown as stored. */
export const genderLabel = (gender: string) => (Object.hasOwn(GENDER_LABELS, gender) ? GENDER_LABELS[gender] : gender)

/** The typed age plus the full years since it was typed. Both dates are YYYY-MM-DD. */
export function currentAge(age: number | null, recordedOn: string | null, today: string) {
  if (age === null) return null
  let passed = 0
  if (recordedOn) {
    passed = Number(today.slice(0, 4)) - Number(recordedOn.slice(0, 4))
    if (today.slice(5) < recordedOn.slice(5)) passed--
    passed = Math.max(passed, 0) // a PC clock set back
  }
  return { years: age + passed, approx: passed > 0 }
}

/** "40 yrs", "~42 yrs" once a year has passed, '' with no age. The doctor may dose by it. */
export function ageText({ age, ageRecordedOn }: Patient, today = istToday()): string {
  const current = currentAge(age, ageRecordedOn, today)
  if (!current) return ''
  return `${current.approx ? '~' : ''}${current.years} ${current.years === 1 ? 'yr' : 'yrs'}`
}
