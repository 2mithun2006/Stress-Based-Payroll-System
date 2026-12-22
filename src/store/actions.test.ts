import { describe, expect, it } from 'vitest'
import { payslipsFor, totalsOf } from '../engine/payroll'
import { emptyData, payrollMonth, sampleData } from '../engine/sample'
import { dataSchema, type Person } from '../engine/types'
import {
  addCheckin,
  approveMonth,
  latestMonth,
  removePerson,
  reopenMonth,
  savePerson,
  savePolicy,
  setAdjustment,
  setEntries,
  startNextMonth,
} from './actions'

const today = new Date(2026, 11, 22)
const month = '2026-12'
const newcomer: Person = {
  id: 'new',
  name: 'New Person',
  role: 'Tester',
  department: 'Engineering',
  salary: 50_000_00,
  taxRate: 5,
  startDate: '2026-12-01',
  endDate: null,
}

describe('sample data', () => {
  it('is valid whatever day it is made on', () => {
    for (let day = 0; day < 366; day += 7) {
      const data = sampleData(new Date(2027, 0, 1 + day))
      const result = dataSchema.safeParse(data)
      expect(result.error?.issues).toBeUndefined()
      expect(Object.keys(data.months)).toHaveLength(6)
    }
  })

  it('never has a check-in from the future', () => {
    const data = sampleData(new Date(2026, 11, 21))
    expect(data.checkins.every((c) => c.day <= '2026-12-21')).toBe(true)
  })

  it('pays last month until the 20th', () => {
    expect(payrollMonth(new Date(2027, 0, 19))).toBe('2026-12')
    expect(payrollMonth(new Date(2027, 0, 20))).toBe('2027-01')
  })

  it('survives being saved and read back', () => {
    const data = sampleData(today)
    expect(dataSchema.parse(JSON.parse(JSON.stringify(data)))).toEqual(data)
    expect(dataSchema.safeParse(emptyData(today)).success).toBe(true)
  })
})

describe('restored data', () => {
  it('is refused without a month to work on', () => {
    expect(dataSchema.safeParse({ ...sampleData(today), months: {} }).success).toBe(false)
  })
})

describe('people', () => {
  it('adds, then updates, the same person', () => {
    const added = savePerson(sampleData(today), newcomer)
    const renamed = savePerson(added, { ...newcomer, name: 'Renamed' })
    expect(renamed.people).toHaveLength(added.people.length)
    expect(renamed.people.at(-1)?.name).toBe('Renamed')
  })

  it('removes someone with everything they entered', () => {
    let data = savePerson(sampleData(today), newcomer)
    data = setEntries(data, month, { new: { overtime: 5, nights: 0, workload: 100 } })
    data = addCheckin(data, { id: 'c', personId: 'new', day: '2026-12-18', value: 3, note: '' })
    data = removePerson(data, 'new')
    expect(JSON.stringify(data)).not.toContain('"new"')
  })

  it('refuses to remove someone who has been paid', () => {
    expect(() => removePerson(sampleData(today), 'person-1')).toThrow('has payslips')
  })
})

describe('payroll month', () => {
  it('fixes payslips on approval and opens them again on reopening', () => {
    const draft = sampleData(today)
    const before = totalsOf(payslipsFor(draft, month))
    const approved = approveMonth(draft, month, '2026-12-22')
    const changed = savePolicy(approved, { ...approved.policy, ceiling: 40 })
    expect(totalsOf(payslipsFor(changed, month))).toEqual(before)

    const reopened = reopenMonth(changed, month)
    expect(totalsOf(payslipsFor(reopened, month)).allowance).toBeGreaterThan(before.allowance)
  })

  it('takes no changes once approved', () => {
    const approved = approveMonth(sampleData(today), month, '2026-12-22')
    const entry = { 'person-1': { overtime: 1, nights: 0, workload: 100 } }
    expect(() => setEntries(approved, month, entry)).toThrow('not open')
    expect(() => approveMonth(approved, month, '2026-12-23')).toThrow('not open')
  })

  it('refuses to approve a payslip below zero', () => {
    const data = setAdjustment(sampleData(today), month, 'person-1', {
      bonus: 0,
      deduction: 900_000_00,
      note: '',
    })
    expect(() => approveMonth(data, month, '2026-12-22')).toThrow('below zero')
  })

  it('starts the next month empty, across a year end', () => {
    const next = startNextMonth(sampleData(today))
    expect(latestMonth(next)).toBe('2027-01')
    expect(totalsOf(payslipsFor(next, '2027-01'))).toMatchObject({ allowance: 0, overtime: 0 })
  })

  it('leaves the data it was given untouched', () => {
    const data = sampleData(today)
    const copy = structuredClone(data)
    approveMonth(setEntries(data, month, { 'person-1': { overtime: 1, nights: 1, workload: 90 } }), month, '2026-12-22')
    startNextMonth(data)
    expect(data).toEqual(copy)
  })
})
