import { expect, it } from 'vitest'
import { parseCsv } from '../lib/csv'
import { payslipsFor, totalsOf } from './payroll'
import { writePayroll } from './payrollFile'
import { sampleData } from './sample'

it('gives each payslip a full row, and the net pay adds up to the month', () => {
  const payslips = payslipsFor(sampleData(new Date(2026, 11, 22)), '2026-12')
  const [headings, ...rows] = parseCsv(writePayroll(payslips))
  expect(rows).toHaveLength(payslips.length)
  expect(rows.every((row) => row.length === headings.length)).toBe(true)

  const at = headings.indexOf('Net pay')
  const net = rows.reduce((sum, row) => sum + Math.round(Number(row[at]) * 100), 0)
  expect(net).toBe(totalsOf(payslips).net)
})
