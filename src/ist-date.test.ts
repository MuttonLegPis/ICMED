import { expect, test } from 'vitest'
import { formatIstDate, msUntilIstMidnight } from './ist-date'

test('the date line turns over at IST midnight', () => {
  const before = new Date('2026-12-27T18:29:59Z')
  expect(formatIstDate(before)).toBe('Sunday, 27 December 2026')
  expect(msUntilIstMidnight(before)).toBe(1000)
  expect(formatIstDate(new Date('2026-12-27T18:30:00Z'))).toBe('Monday, 28 December 2026')
  expect(msUntilIstMidnight(new Date('2026-12-27T18:30:00Z'))).toBe(86_400_000)
})
