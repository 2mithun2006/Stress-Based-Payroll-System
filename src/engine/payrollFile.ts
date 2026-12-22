import { toCsv } from '../lib/csv'
import { toUnits } from '../lib/money'
import type { Payslip } from './types'

/** A month of payslips as a CSV file, one row each, for a bank or an accountant. */
export function writePayroll(payslips: Payslip[]): string {
  return toCsv([
    [
      'Name',
      'Role',
      'Department',
      'Days paid',
      'Stress score',
      'Base pay',
      'Overtime (hours)',
      'Overtime pay',
      'Stress allowance (%)',
      'Stress allowance',
      'Bonus',
      'Gross pay',
      'Provident fund',
      'Income tax',
      'Other deductions',
      'Net pay',
      'Note',
    ],
    ...payslips.map((p) => [
      p.name,
      p.role,
      p.department,
      p.daysPaid,
      p.score,
      toUnits(p.base),
      p.readings.overtime,
      toUnits(p.overtime),
      p.allowanceRate,
      toUnits(p.allowance),
      toUnits(p.bonus),
      toUnits(p.gross),
      toUnits(p.providentFund),
      toUnits(p.tax),
      toUnits(p.deduction),
      toUnits(p.net),
      p.note,
    ]),
  ])
}
