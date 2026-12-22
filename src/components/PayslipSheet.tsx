import type { Payslip } from '../engine/types'
import { moneyExact, type Currency, type Money } from '../lib/money'
import { monthLabel } from '../lib/months'
import { useTween } from '../lib/motion'
import s from './PayslipSheet.module.css'

/** The payslip as a printed slip, with the net pay below the tear line. */
export function PayslipSheet({
  payslip,
  company,
  currency,
}: {
  payslip: Payslip
  company: string
  currency: Currency
}) {
  const [base, overtime, allowance, bonus, gross, fund, tax, deduction, net] = useTween([
    payslip.base,
    payslip.overtime,
    payslip.allowance,
    payslip.bonus,
    payslip.gross,
    payslip.providentFund,
    payslip.tax,
    payslip.deduction,
    payslip.net,
  ])
  const show = (amount: Money) => moneyExact(Math.round(amount), currency)
  const less = (amount: Money) => `−${show(amount)}`

  return (
    <article className={s.sheet} aria-label={`Payslip for ${payslip.name}, ${monthLabel(payslip.month)}`}>
      <div className={s.body}>
        <header>
          <div>
            <h3>{payslip.name}</h3>
            <p>{[payslip.role, payslip.department].filter(Boolean).join(', ')}</p>
          </div>
          <div>
            {company && <p className={s.company}>{company}</p>}
            <p>{monthLabel(payslip.month)}</p>
          </div>
        </header>

        <dl>
          <Line label="Base pay" value={show(base)}>
            {payslip.daysPaid < payslip.daysInMonth &&
              `${payslip.daysPaid} of ${payslip.daysInMonth} days`}
          </Line>
          <Line label="Overtime" value={show(overtime)} open={payslip.overtime > 0}>
            {payslip.readings.overtime} {payslip.readings.overtime === 1 ? 'hour' : 'hours'}
          </Line>
          <Line label="Stress allowance" value={show(allowance)} open={payslip.allowance > 0} strong>
            {payslip.allowanceRate}% of base pay, for a score of {payslip.score}
          </Line>
          <Line label="Bonus" value={show(bonus)} open={payslip.bonus > 0}>
            {payslip.note}
          </Line>
          <Line label="Gross pay" value={show(gross)} total />
          <Line label="Provident fund" value={less(fund)} open={payslip.providentFund > 0} />
          <Line label="Income tax" value={less(tax)} open={payslip.tax > 0} />
          <Line label="Other deductions" value={less(deduction)} open={payslip.deduction > 0}>
            {payslip.bonus === 0 && payslip.note}
          </Line>
        </dl>
      </div>
      <div className={s.stub}>
        <span>Net pay</span>
        <strong>{show(net)}</strong>
      </div>
    </article>
  )
}

/** A line on the slip. One that is worth nothing folds away. */
function Line({
  label,
  value,
  children,
  open = true,
  strong,
  total,
}: {
  label: string
  value: string
  children?: React.ReactNode
  open?: boolean
  strong?: boolean
  total?: boolean
}) {
  return (
    <div className={s.line} data-open={open} data-strong={strong} data-total={total} inert={!open}>
      <div>
        <dt>
          {label}
          {children && <small>{children}</small>}
        </dt>
        <dd>{value}</dd>
      </div>
    </div>
  )
}
