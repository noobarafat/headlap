import type { Day, Rules } from './types.ts'

const MS = 86_400_000
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const num = (d: Day) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / MS
const day = (n: number): Day => new Date(n * MS).toISOString().slice(0, 10)

export const isDay = (s: unknown): s is Day =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && day(num(s)) === s
export const addDays = (d: Day, n: number): Day => day(num(d) + n)
/** Whole days from a to b. Positive when b is later. */
export const between = (a: Day, b: Day) => num(b) - num(a)
export const weekday = (d: Day) => new Date(num(d) * MS).getUTCDay()
export const makeDay = (y: number, m: number, d: number): Day => day(Date.UTC(y, m - 1, d) / MS)
export const later = (a: Day, b: Day | '') => (b && b > a ? b : a)

/** New Year's Day, July 4, Thanksgiving and Christmas. Nobody wants a follow-up about a roof on those. */
export function holiday(d: Day): boolean {
  const md = d.slice(5),
    n = +d.slice(8, 10)
  return (
    md === '01-01' ||
    md === '07-04' ||
    md === '12-25' ||
    (d.slice(5, 7) === '11' && weekday(d) === 4 && n >= 22 && n <= 28)
  )
}

/** The first day on or after d when messages are allowed to go out. */
export function sendDay(d: Day, rules: Pick<Rules, 'days'>): Day {
  if (!rules.days.length) return d
  let x = d
  while (!rules.days.includes(weekday(x)) || holiday(x)) x = addDays(x, 1)
  return x
}

/** Dec 30 */
export const short = (d: Day) => `${MONTHS[+d.slice(5, 7) - 1].slice(0, 3)} ${+d.slice(8, 10)}`
/** December 30 */
export const long = (d: Day) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}`
/** Wed, Dec 30 */
export const dated = (d: Day) => `${WEEKDAYS[weekday(d)].slice(0, 3)}, ${short(d)}`
/** "on Tuesday" within the last week, "on December 12" before that. */
export const onWhen = (d: Day, today: Day) => (between(d, today) < 7 ? `on ${WEEKDAYS[weekday(d)]}` : `on ${long(d)}`)
/** today, tomorrow, Monday, Jan 14 */
export function soon(d: Day, today: Day) {
  const n = between(today, d)
  if (n <= 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n < 7) return WEEKDAYS[weekday(d)]
  return short(d)
}
/** today, yesterday, 12 days ago, 3 months ago */
export function ago(d: Day, today: Day) {
  const n = between(d, today)
  if (n <= 0) return 'today'
  if (n === 1) return 'yesterday'
  if (n < 60) return `${n} days ago`
  return `${Math.round(n / 30)} months ago`
}
