const parts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** "Sunday, 27 December 2026". Built from parts because the locale's punctuation varies. */
export function formatIstDate(date = new Date()): string {
  const p = Object.fromEntries(parts.formatToParts(date).map((part) => [part.type, part.value]))
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`
}

const short = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** "27 Dec 2026". From en-US parts, because en-GB writes "Sept". */
export function formatShortDate(date: Date): string {
  const p = Object.fromEntries(short.formatToParts(date).map((part) => [part.type, part.value]))
  return `${p.day} ${p.month} ${p.year}`
}

const DAY_MS = 86_400_000
// IST is UTC+5:30 all year.
const IST_OFFSET_MS = 5.5 * 3_600_000

export function msUntilIstMidnight(date = new Date()): number {
  return DAY_MS - ((date.getTime() + IST_OFFSET_MS) % DAY_MS)
}

/** India's date as YYYY-MM-DD. */
export function istToday(date = new Date()): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10)
}

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: 'numeric',
  minute: '2-digit',
  hourCycle: 'h12',
})

/** "10:42 am". Joined by hand, as the locale's space before "am" varies. */
export function formatIstTime(date: Date): string {
  const p = Object.fromEntries(clock.formatToParts(date).map((part) => [part.type, part.value]))
  return `${p.hour}:${p.minute} ${p.dayPeriod}`
}
