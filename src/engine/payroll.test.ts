import { describe, expect, it } from 'vitest'
import { calculatePayslip, daysEmployed, DEFAULT_POLICY, EMPTY_ADJUSTMENT, payslipsFor, totalsOf } from './payroll'
import type { AppData, Person, Readings } from './types'

const person: Person = {
  id: 'p1',
  name: 'Asha Menon',
  role: 'Engineer',
  department: 'Engineering',
  salary: 88_000_00,
  taxRate: 10,
  startDate: '2024-04-01',
  endDate: null,
}

const calm: Readings = { overtime: 0, nights: 0, workload: 100, checkin: null }

const slip = (changes: Partial<Parameters<typeof calculatePayslip>[0]> = {}) =>
  calculatePayslip({
    person,
    month: '2026-12',
    readings: calm,
    adjustment: EMPTY_ADJUSTMENT,
    policy: DEFAULT_POLICY,
    ...changes,
  })

describe('daysEmployed', () => {
  it('counts the whole month for someone already there', () => {
    expect(daysEmployed(person, '2026-02')).toBe(28)
    expect(daysEmployed(person, '2028-02')).toBe(29)
  })

  it('counts from the first day and up to the last day, both included', () => {
    expect(daysEmployed({ startDate: '2026-12-22', endDate: null }, '2026-12')).toBe(10)
    expect(daysEmployed({ startDate: '2020-01-01', endDate: '2026-12-05' }, '2026-12')).toBe(5)
    expect(daysEmployed({ startDate: '2026-12-10', endDate: '2026-12-10' }, '2026-12')).toBe(1)
  })

  it('is 0 before someone joins and after they leave', () => {
    expect(daysEmployed({ startDate: '2027-01-01', endDate: null }, '2026-12')).toBe(0)
    expect(daysEmployed({ startDate: '2020-01-01', endDate: '2026-11-30' }, '2026-12')).toBe(0)
  })
})

describe('calculatePayslip', () => {
  it('pays plain base pay when nothing else happened', () => {
    expect(slip()).toMatchObject({
      base: 88_000_00,
      overtime: 0,
      allowance: 0,
      gross: 88_000_00,
      providentFund: 10_560_00,
      tax: 8_800_00,
      net: 68_640_00,
    })
  })

  it('pays overtime at the policy rate', () => {
    // 88,000 / 176 hours = 500 an hour, times 1.5, times 10 hours.
    expect(slip({ readings: { ...calm, overtime: 10 } }).overtime).toBe(7_500_00)
  })

  it('adds the allowance the printed score and rate give', () => {
    const result = slip({ readings: { overtime: 40, nights: 4, workload: 150, checkin: 3 } })
    expect(result.score).toBe(80)
    expect(result.allowanceRate).toBe(13.33)
    expect(result.allowance).toBe(11_730_40)
  })

  it('pays part of the base for part of a month', () => {
    const joined = { ...person, startDate: '2026-12-17' }
    expect(slip({ person: joined })).toMatchObject({ daysPaid: 15, base: 42_580_65 })
  })

  it('adds a bonus and takes a deduction', () => {
    const result = slip({ adjustment: { bonus: 5_000_00, deduction: 2_000_00, note: 'Referral' } })
    expect(result.gross).toBe(93_000_00)
    expect(result.net).toBe(93_000_00 - 10_560_00 - 9_300_00 - 2_000_00)
  })

  it('always adds up, whatever the amounts', () => {
    for (let i = 1; i < 300; i++) {
      const result = slip({
        person: { ...person, salary: 1_234_567 + i * 7_919, taxRate: (i % 37) + 0.25 },
        readings: { overtime: (i % 90) / 2, nights: i % 9, workload: 90 + (i % 70), checkin: 1 + (i % 5) },
        adjustment: { bonus: i * 131, deduction: i * 17, note: '' },
      })
      expect(result.gross).toBe(result.base + result.overtime + result.allowance + result.bonus)
      expect(result.net).toBe(result.gross - result.providentFund - result.tax - result.deduction)
      expect(Number.isInteger(result.net)).toBe(true)
    }
  })
})

describe('payslipsFor', () => {
  const data: AppData = {
    version: 1,
    sample: false,
    company: { name: 'Test', currency: 'INR' },
    policy: DEFAULT_POLICY,
    people: [person, { ...person, id: 'p2', startDate: '2027-02-01' }],
    months: {
      '2026-12': {
        status: 'draft',
        approvedOn: null,
        entries: { p1: { overtime: 40, nights: 0, workload: 100 } },
        adjustments: {},
        payslips: null,
      },
    },
    checkins: [
      { id: 'c1', personId: 'p1', day: '2026-12-04', value: 4, note: '' },
      { id: 'c2', personId: 'p1', day: '2026-12-11', value: 2, note: '' },
      { id: 'c3', personId: 'p1', day: '2026-11-27', value: 5, note: '' },
    ],
    reliefs: [],
  }

  it('leaves out people who are not employed that month', () => {
    expect(payslipsFor(data, '2026-12').map((p) => p.personId)).toEqual(['p1'])
  })

  it('averages only the check-ins from that month', () => {
    expect(payslipsFor(data, '2026-12')[0].readings.checkin).toBe(3)
  })

  it('returns approved payslips as they were, even after the policy changes', () => {
    const fixed = payslipsFor(data, '2026-12')
    const approved: AppData = {
      ...data,
      policy: { ...DEFAULT_POLICY, ceiling: 50, threshold: 0 },
      months: { '2026-12': { ...data.months['2026-12'], status: 'approved', payslips: fixed } },
    }
    expect(payslipsFor(approved, '2026-12')).toBe(fixed)
  })

  it('totals what it lists', () => {
    const totals = totalsOf(payslipsFor(data, '2026-12'))
    expect(totals).toMatchObject({ people: 1, base: 88_000_00, over: 1 })
    expect(totalsOf([]).averageScore).toBe(0)
  })
})
