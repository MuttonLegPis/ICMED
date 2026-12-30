import { expect, test } from 'vitest'
import { formatIstDate, formatIstTime, formatShortDate, istToday, msUntilIstMidnight } from './ist-date'

test('the date line turns over at IST midnight', () => {
  const before = new Date('2026-12-27T18:29:59Z')
  expect(formatIstDate(before)).toBe('Sunday, 27 December 2026')
  expect(msUntilIstMidnight(before)).toBe(1000)
  expect(formatIstDate(new Date('2026-12-27T18:30:00Z'))).toBe('Monday, 28 December 2026')
  expect(msUntilIstMidnight(new Date('2026-12-27T18:30:00Z'))).toBe(86_400_000)
})

test("India's date turns over at 18:30 UTC", () => {
  expect(istToday(new Date('2026-12-27T18:29:59Z'))).toBe('2026-12-27')
  expect(istToday(new Date('2026-12-27T18:30:00Z'))).toBe('2026-12-28')
})

test('the short date writes Sep, and turns over at 18:30 UTC', () => {
  expect(formatShortDate(new Date('2026-12-27T05:00:00Z'))).toBe('27 Dec 2026')
  expect(formatShortDate(new Date('2026-09-05T05:00:00Z'))).toBe('5 Sep 2026')
  expect(formatShortDate(new Date('2026-12-27T18:30:00Z'))).toBe('28 Dec 2026')
})

test('the time of day in India, on a 12-hour clock', () => {
  expect(formatIstTime(new Date('2026-12-26T18:35:00Z'))).toBe('12:05 am')
  expect(formatIstTime(new Date('2026-12-27T06:30:00Z'))).toBe('12:00 pm')
  expect(formatIstTime(new Date('2026-12-27T05:12:09Z'))).toBe('10:42 am')
})
