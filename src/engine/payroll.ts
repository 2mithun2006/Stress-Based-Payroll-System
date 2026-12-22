import { daysInMonth, dayIn, toDate, type MonthKey } from '../lib/months'
import { percentOf } from '../lib/money'
import { allowanceRate, stressScore } from './score'
import type { Adjustment, AppData, Checkin, Entry, Payslip, Person, Policy, Readings } from './types'

export const EMPTY_ENTRY: Entry = { overtime: 0, nights: 0, workload: 100 }
export const EMPTY_ADJUSTMENT: Adjustment = { bonus: 0, deduction: 0, note: '' }

/** Days of the month the person is employed, counting both ends. */
export function daysEmployed(person: Pick<Person, 'startDate' | 'endDate'>, month: MonthKey): number {
  const days = daysInMonth(month)
  const first = dayIn(month, 1)
  const last = dayIn(month, days)
  const from = person.startDate > first ? person.startDate : first
  const to = person.endDate !== null && person.endDate < last ? person.endDate : last
  if (from > to) return 0
  return toDate(to).getDate() - toDate(from).getDate() + 1
}

export function averageCheckin(checkins: Checkin[], personId: string, month: MonthKey): number | null {
  const own = checkins.filter((c) => c.personId === personId && c.day.startsWith(month))
  if (own.length === 0) return null
  return own.reduce((sum, c) => sum + c.value, 0) / own.length
}

export function readingsFor(data: AppData, personId: string, month: MonthKey): Readings {
  const entry = data.months[month]?.entries[personId] ?? EMPTY_ENTRY
  return { ...entry, checkin: averageCheckin(data.checkins, personId, month) }
}

/** Works out one payslip. Every amount is rounded once, then only added. */
export function calculatePayslip(input: {
  person: Person
  month: MonthKey
  readings: Readings
  adjustment: Adjustment
  policy: Policy
}): Payslip {
  const { person, month, readings, adjustment, policy } = input
  const days = daysInMonth(month)
  const daysPaid = daysEmployed(person, month)
  const { score, parts } = stressScore(readings, policy)
  const rate = allowanceRate(score, policy)

  const base = Math.round((person.salary * daysPaid) / days)
  const overtime = Math.round(
    (person.salary * Math.round(readings.overtime * 100) * Math.round(policy.overtimeRate * 100)) /
      (policy.monthlyHours * 10_000),
  )
  const allowance = percentOf(base, rate)
  const gross = base + overtime + allowance + adjustment.bonus
  const providentFund = percentOf(base, policy.providentFund)
  const tax = percentOf(gross, person.taxRate)

  return {
    personId: person.id,
    month,
    name: person.name,
    role: person.role,
    department: person.department,
    daysPaid,
    daysInMonth: days,
    readings,
    score,
    parts,
    threshold: policy.threshold,
    ceiling: policy.ceiling,
    allowanceRate: rate,
    base,
    overtime,
    allowance,
    bonus: adjustment.bonus,
    gross,
    providentFund,
    tax,
    deduction: adjustment.deduction,
    net: gross - providentFund - tax - adjustment.deduction,
    note: adjustment.note,
  }
}

/**
 * The payslips for a month: the ones fixed at approval, or for a draft, worked
 * out from the current hours, check-ins and policy.
 */
export function payslipsFor(data: AppData, month: MonthKey, policy: Policy = data.policy): Payslip[] {
  const record = data.months[month]
  if (!record) return []
  if (record.payslips) return record.payslips
  return data.people
    .filter((person) => daysEmployed(person, month) > 0)
    .map((person) =>
      calculatePayslip({
        person,
        month,
        readings: readingsFor(data, person.id, month),
        adjustment: record.adjustments[person.id] ?? EMPTY_ADJUSTMENT,
        policy,
      }),
    )
}

export interface Totals {
  people: number
  base: number
  overtime: number
  allowance: number
  bonus: number
  gross: number
  providentFund: number
  tax: number
  deduction: number
  net: number
  averageScore: number
  /** People whose score is over the threshold, so they get an allowance. */
  over: number
}

export function totalsOf(payslips: Payslip[]): Totals {
  const sum = (pick: (p: Payslip) => number) => payslips.reduce((total, p) => total + pick(p), 0)
  return {
    people: payslips.length,
    base: sum((p) => p.base),
    overtime: sum((p) => p.overtime),
    allowance: sum((p) => p.allowance),
    bonus: sum((p) => p.bonus),
    gross: sum((p) => p.gross),
    providentFund: sum((p) => p.providentFund),
    tax: sum((p) => p.tax),
    deduction: sum((p) => p.deduction),
    net: sum((p) => p.net),
    averageScore: payslips.length ? sum((p) => p.score) / payslips.length : 0,
    over: payslips.filter((p) => p.score > p.threshold).length,
  }
}

export const DEFAULT_POLICY: Policy = {
  signals: {
    overtime: { weight: 35, limit: 40 },
    nights: { weight: 20, limit: 8 },
    workload: { weight: 25, limit: 150 },
    checkin: { weight: 20, limit: 5 },
  },
  threshold: 40,
  ceiling: 20,
  overtimeRate: 1.5,
  monthlyHours: 176,
  providentFund: 12,
}
