import { BandTag } from '../../components/Band'
import { LoadDisc, SameDisc } from '../../components/LoadDisc'
import { PayslipSheet } from '../../components/PayslipSheet'
import { bandOf, SIGNAL_INFO } from '../../engine/score'
import type { Payslip } from '../../engine/types'
import { moneyExact } from '../../lib/money'
import { monthName } from '../../lib/months'
import { useData } from '../../store/store'
import s from './PayslipDocument.module.css'

/** A payslip with the working behind its stress allowance. */
export function PayslipDocument({ payslip }: { payslip: Payslip }) {
  const data = useData()
  const { name, currency } = data.company
  const draft = data.months[payslip.month]?.status === 'draft'
  return (
    <div className={s.document}>
      <div>
        {draft && (
          <p className={s.draft}>
            Draft. The amounts can change until {monthName(payslip.month)} is approved.
          </p>
        )}
        <PayslipSheet payslip={payslip} company={name} currency={currency} />
      </div>
      <Working payslip={payslip} />
    </div>
  )
}

function Working({ payslip }: { payslip: Payslip }) {
  const { currency } = useData().company
  const { score, threshold, ceiling, allowanceRate: rate, base, allowance, parts, readings } = payslip
  return (
    <section className={s.working} aria-label="How the stress allowance was worked out">
      <h2>How the stress allowance was worked out</h2>
      <div className={s.score}>
        <SameDisc of={payslip.personId}>
          <LoadDisc parts={parts} size={72} />
        </SameDisc>
        <p>
          <strong>{score}</strong> out of 100
          <BandTag band={bandOf(score, threshold)} />
        </p>
      </div>
      <table>
        <thead>
          <tr>
            <th>Signal</th>
            <th>{monthName(payslip.month)}</th>
            <th>Counts in full at</th>
            <th>Points</th>
          </tr>
        </thead>
        <tbody>
          {parts.map((part) => {
            const { label, describe } = SIGNAL_INFO[part.signal]
            const value = readings[part.signal]
            return (
              <tr key={part.signal}>
                <th scope="row">{label}</th>
                <td>{value === null ? 'None' : describe(value)}</td>
                <td>{describe(part.limit)}</td>
                <td>
                  {part.points} of {Math.round(part.most)}
                </td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Stress score</th>
            <td />
            <td />
            <td>{score} of 100</td>
          </tr>
        </tfoot>
      </table>
      {score > threshold ? (
        <>
          <p>
            The allowance starts above a score of {threshold} and climbs in a straight line to{' '}
            {ceiling}% of base pay at 100.
          </p>
          <ol className={s.sums}>
            <li>
              <span>
                ({score} − {threshold}) ÷ (100 − {threshold}) × {ceiling}%
              </span>
              <strong>{rate}%</strong>
            </li>
            <li>
              <span>
                {rate}% of {moneyExact(base, currency)}
              </span>
              <strong>{moneyExact(allowance, currency)}</strong>
            </li>
          </ol>
        </>
      ) : (
        <p>
          The allowance starts above a score of {threshold}, so a score of {score} adds nothing this
          month.
        </p>
      )}
    </section>
  )
}
