import { Link, useParams } from 'react-router'
import { Button, ButtonLink } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { payslipsFor } from '../../engine/payroll'
import { monthLabel } from '../../lib/months'
import { useData } from '../../store/store'
import { NotFound } from '../NotFound'
import s from './Payslip.module.css'
import { PayslipDocument } from './PayslipDocument'

function usePayslips() {
  const { month = '' } = useParams()
  const data = useData()
  const payslips = payslipsFor(data, month).toSorted((a, b) => a.name.localeCompare(b.name))
  return { month, payslips }
}

/** One person's payslip, with the ones before and after it a step away. */
export function Payslip() {
  const { personId } = useParams()
  const { month, payslips } = usePayslips()
  const at = payslips.findIndex((payslip) => payslip.personId === personId)
  if (at < 0) return <Missing />
  const payslip = payslips[at]
  const step = (to: number, label: string, icon: 'left' | 'right') =>
    payslips[to] ? (
      <Link
        to={`/app/payroll/${month}/${payslips[to].personId}`}
        replace
        aria-label={`${label}: ${payslips[to].name}`}
        title={payslips[to].name}
      >
        <Icon name={icon} />
      </Link>
    ) : (
      <span>
        <Icon name={icon} />
      </span>
    )

  return (
    <>
      <title>{`Payslip for ${payslip.name}, ${monthLabel(month)}`}</title>
      <div className={s.tools}>
        <Link to="/app/payroll" className={s.back}>
          <Icon name="left" />
          Payroll
        </Link>
        <h1 className="visually-hidden">
          Payslip for {payslip.name}, {monthLabel(month)}
        </h1>
        <nav aria-label="Payslips" className={s.steps}>
          {step(at - 1, 'Previous payslip', 'left')}
          {at + 1} of {payslips.length}
          {step(at + 1, 'Next payslip', 'right')}
        </nav>
        <Button kind="primary" onClick={() => window.print()}>
          <Icon name="print" />
          Print or save as PDF
        </Button>
      </div>
      <PayslipDocument key={payslip.personId} payslip={payslip} />
    </>
  )
}

/** A whole month of payslips, one to a page when printed. */
export function Payslips() {
  const { month, payslips } = usePayslips()
  if (payslips.length === 0) return <Missing />
  return (
    <>
      <title>{`Payslips, ${monthLabel(month)}`}</title>
      <div className={s.tools}>
        <Link to="/app/payroll" className={s.back}>
          <Icon name="left" />
          Payroll
        </Link>
        <h1>
          {payslips.length} {payslips.length === 1 ? 'payslip' : 'payslips'} for {monthLabel(month)}
        </h1>
        <Button kind="primary" onClick={() => window.print()}>
          <Icon name="print" />
          Print or save as PDF
        </Button>
      </div>
      <div className={s.all}>
        {payslips.map((payslip) => (
          <PayslipDocument key={payslip.personId} payslip={payslip} />
        ))}
      </div>
    </>
  )
}

function Missing() {
  return (
    <NotFound title="There is no payslip here">
      <ButtonLink kind="primary" to="/app/payroll">
        Go to Payroll
      </ButtonLink>
    </NotFound>
  )
}
