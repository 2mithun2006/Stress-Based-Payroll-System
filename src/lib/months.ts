/** Months are "2026-12" and days are "2026-12-22", always in local time. */
export type MonthKey = string
export type DayKey = string

const pad = (n: number) => String(n).padStart(2, '0')

export function dayKey(date: Date): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export const getToday = (): DayKey => dayKey(new Date())

export function monthOf(day: DayKey | Date): MonthKey {
  return (typeof day === 'string' ? day : dayKey(day)).slice(0, 7)
}

function split(month: MonthKey): [number, number] {
  const [year, index] = month.split('-').map(Number)
  return [year, index]
}

export function addMonths(month: MonthKey, by: number): MonthKey {
  const [year, index] = split(month)
  const date = new Date(year, index - 1 + by, 1)
  return monthOf(date)
}

export function daysInMonth(month: MonthKey): number {
  const [year, index] = split(month)
  return new Date(year, index, 0).getDate()
}

export function dayIn(month: MonthKey, day: number): DayKey {
  return `${month}-${pad(day)}`
}

export function toDate(day: DayKey): Date {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

export function isDayKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return dayKey(toDate(value)) === value
}

const longMonth = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' })
const shortMonth = new Intl.DateTimeFormat('en', { month: 'short' })
const justMonth = new Intl.DateTimeFormat('en', { month: 'long' })
const longDay = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' })

const firstOf = (month: MonthKey) => toDate(dayIn(month, 1))

/** "December 2026" */
export const monthLabel = (month: MonthKey) => longMonth.format(firstOf(month))
/** "December" */
export const monthName = (month: MonthKey) => justMonth.format(firstOf(month))
/** "Dec" */
export const monthShort = (month: MonthKey) => shortMonth.format(firstOf(month))
/** "Dec 22, 2026" */
export const dayLabel = (day: DayKey) => longDay.format(toDate(day))
