import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Band } from '../../components/Band'
import { Button, ButtonLink } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { Icon } from '../../components/Icon'
import { MonthPicker } from '../../components/MonthPicker'
import { PageHeader } from '../../components/PageHeader'
import { PersonCell } from '../../components/PersonCell'
import t from '../../components/Table.module.css'
import { payslipsFor, totalsOf, type Totals } from '../../engine/payroll'
import { writePayroll } from '../../engine/payrollFile'
import type { Payslip } from '../../engine/types'
import { download } from '../../lib/download'
import { money, type Currency } from '../../lib/money'
import { addMonths, dayLabel, getToday, monthLabel, monthName } from '../../lib/months'
import { useTweened } from '../../lib/motion'
import { toast } from '../../lib/toast'
import { approveMonth, reopenMonth, startNextMonth } from '../../store/actions'
import { chooseMonth, useMonth } from '../../store/month'
import { change, useData } from '../../store/store'
import { AdjustDialog } from './AdjustDialog'
import s from './Payroll.module.css'

export function Payroll() {
  const data = useData()
  const { month, record, months } = useMonth()
  const [open, setOpen] = useState<'approve' | 'reopen' | null>(null)
  const [adjusting, setAdjusting] = useState<Payslip | null>(null)
  const { currency } = data.company
  const payslips = useMemo(
    () => payslipsFor(data, month).toSorted((a, b) => a.name.localeCompare(b.name)),
    [data, month],
  )
  const totals = totalsOf(payslips)
  const draft = record.status === 'draft'
  const below = payslips.filter((payslip) => payslip.net < 0)
  const isLatest = month === months.at(-1)
  const next = addMonths(month, 1)

  return (
    <>
      <PageHeader
        title="Payroll"
        actions={
          <>
            <MonthPicker />
            {draft ? (
              <Button
                kind="primary"
                disabled={payslips.length === 0 || below.length > 0}
                onClick={() => setOpen('approve')}
              >
                Approve {monthName(month)}
              </Button>
            ) : (
              <>
                <Button onClick={() => setOpen('reopen')}>Reopen</Button>
                {isLatest && (
                  <Button
                    kind="primary"
                    onClick={() => {
                      const undo = change(startNextMonth)
                      chooseMonth(null)
                      toast(`${monthLabel(next)} started`, undo)
                    }}
                  >
                    Start {monthName(next)}
                  </Button>
                )}
              </>
            )}
          </>
        }
      >
        {draft
          ? 'This is a draft. It follows the timesheet, check-ins and policy until you approve it.'
          : `Approved on ${dayLabel(record.approvedOn!)}. These payslips are final.`}
      </PageHeader>

      {payslips.length === 0 ? (
        <div className={s.empty}>
          <p>Nobody is on the team in {monthLabel(month)}, so there is nothing to pay.</p>
          <ButtonLink kind="primary" to="/app/people?add">
            Add a person
          </ButtonLink>
        </div>
      ) : (
        <>
          {below.length > 0 && draft && (
            <p className={s.problem} role="alert">
              {below.map((payslip) => payslip.name).join(', ')}{' '}
              {below.length === 1 ? 'has' : 'have'} a deduction larger than their pay. Lower it to
              approve {monthName(month)}.
            </p>
          )}
          <Total totals={totals} approved={!draft} currency={currency} />
          <div className={s.bar}>
            <h2>Payslips</h2>
            <Button
              small
              onClick={() => download(`payroll-${month}.csv`, writePayroll(payslips), 'text/csv')}
            >
              <Icon name="download" />
              Download CSV
            </Button>
            <ButtonLink small to={`/app/payroll/${month}`}>
              <Icon name="print" />
              Print all
            </ButtonLink>
          </div>
          <PayTable payslips={payslips} totals={totals} draft={draft} onAdjust={setAdjusting} />
        </>
      )}

      {adjusting && <AdjustDialog payslip={adjusting} onClose={() => setAdjusting(null)} />}
      {open === 'approve' && (
        <Dialog title={`Approve ${monthLabel(month)}?`} onClose={() => setOpen(null)}>
          <p>
            This makes {payslips.length} {payslips.length === 1 ? 'payslip' : 'payslips'} final, with{' '}
            {money(totals.net, currency)} in net pay. Later changes to hours, check-ins, people or
            policy won’t alter them.
          </p>
          <Unfinished payslips={payslips} />
          <DialogActions>
            <Button onClick={() => setOpen(null)}>Cancel</Button>
            <Button
              kind="primary"
              onClick={() => {
                const undo = change((now) => approveMonth(now, month, getToday()))
                setOpen(null)
                toast(`${monthLabel(month)} approved`, undo)
              }}
            >
              Approve {monthName(month)}
            </Button>
          </DialogActions>
        </Dialog>
      )}
      {open === 'reopen' && (
        <Dialog title={`Reopen ${monthLabel(month)}?`} onClose={() => setOpen(null)}>
          <p>
            Its payslips turn back into a draft and are worked out again with today’s policy and pay,
            so amounts may change. Anyone who already has their payslip will need a new one.
          </p>
          <DialogActions>
            <Button onClick={() => setOpen(null)}>Cancel</Button>
            <Button
              kind="primary"
              onClick={() => {
                const undo = change((now) => reopenMonth(now, month))
                setOpen(null)
                toast(`${monthLabel(month)} reopened`, undo)
              }}
            >
              Reopen {monthName(month)}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  )
}

/** Things worth a second look before the numbers are final. */
function Unfinished({ payslips }: { payslips: Payslip[] }) {
  const quiet = payslips.filter((p) => p.readings.checkin === null)
  const empty = payslips.filter(
    ({ readings }) => readings.overtime === 0 && readings.nights === 0 && readings.workload === 100,
  )
  const names = (list: Payslip[]) =>
    list.length <= 3 ? new Intl.ListFormat('en').format(list.map((p) => p.name)) : `${list.length} people`
  if (quiet.length === 0 && empty.length === 0) return null
  return (
    <ul className={s.unfinished}>
      {quiet.length > 0 && (
        <li>
          {names(quiet)} {quiet.length === 1 ? 'has' : 'have'} no check-in, so the other three signals
          make up the score.
        </li>
      )}
      {empty.length > 0 && (
        <li>
          {names(empty)} {empty.length === 1 ? 'has' : 'have'} nothing entered in the timesheet.
        </li>
      )}
    </ul>
  )
}

function Total({
  totals,
  approved,
  currency,
}: {
  totals: Totals
  approved: boolean
  currency: Currency
}) {
  const net = useTweened(totals.net)
  const show = (value: number) => money(value, currency)
  const parts = [
    { key: 'base', label: 'Base pay', value: totals.base },
    { key: 'overtime', label: 'Overtime', value: totals.overtime },
    { key: 'bonus', label: 'Bonus', value: totals.bonus },
    { key: 'allowance', label: 'Stress allowance', value: totals.allowance },
  ].filter((part) => part.value > 0)
  const taken = [
    { label: 'Provident fund', value: totals.providentFund },
    { label: 'Income tax', value: totals.tax },
    { label: 'Other deductions', value: totals.deduction },
  ].filter((part) => part.value > 0)

  return (
    <section className={s.total} data-approved={approved} aria-label="Totals">
      <p className={s.net}>
        <strong>{show(net)}</strong>
        <span>
          net pay for {totals.people} {totals.people === 1 ? 'person' : 'people'}
        </span>
      </p>
      <dl className={s.taken}>
        <div>
          <dt>Gross pay</dt>
          <dd>{show(totals.gross)}</dd>
        </div>
        {taken.map((part) => (
          <div key={part.label}>
            <dt>{part.label}</dt>
            <dd>−{show(part.value)}</dd>
          </div>
        ))}
      </dl>
      <div className={s.split}>
        <div aria-hidden="true">
          {parts.map((part) => (
            <i key={part.key} data-part={part.key} style={{ flexGrow: part.value }} />
          ))}
        </div>
        <dl>
          {parts.map((part) => (
            <div key={part.key}>
              <dt>
                <i data-part={part.key} />
                {part.label}
              </dt>
              <dd>{show(part.value)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function PayTable({
  payslips,
  totals,
  draft,
  onAdjust,
}: {
  payslips: Payslip[]
  totals: Totals
  draft: boolean
  onAdjust: (payslip: Payslip) => void
}) {
  const { currency } = useData().company
  const show = (value: number) => money(value, currency)
  const orNone = (value: number) => (value > 0 ? show(value) : <span className={t.muted}>None</span>)
  const taken = (p: Pick<Payslip, 'providentFund' | 'tax' | 'deduction'>) =>
    p.providentFund + p.tax + p.deduction
  return (
    <div className={t.scroll}>
      <table className={`${t.table} ${t.stacks} ${s.table}`}>
        <thead>
          <tr>
            <th>Name</th>
            <th>Score</th>
            <th className={t.number}>Base pay</th>
            <th className={t.number}>Overtime</th>
            <th className={t.number}>Stress allowance</th>
            <th className={t.number}>Bonus</th>
            <th className={t.number}>Taken off</th>
            <th className={t.number}>Net pay</th>
            <th>
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {payslips.map((p) => (
            <tr key={p.personId}>
              <th scope="row">
                <PersonCell id={p.personId} name={p.name} parts={p.parts} size={36} />
              </th>
              <td className={s.scored} data-label="Score">
                <span className={s.score}>
                  <strong>{p.score}</strong>
                  <Band score={p.score} threshold={p.threshold} />
                </span>
              </td>
              <td className={`${t.number} ${s.detail}`} data-label="Base pay">
                {show(p.base)}
              </td>
              <td className={`${t.number} ${s.detail}`} data-label="Overtime">
                {orNone(p.overtime)}
              </td>
              <td className={`${t.number} ${s.detail}`} data-label="Stress allowance">
                {orNone(p.allowance)}
              </td>
              <td className={`${t.number} ${s.detail}`} data-label="Bonus">
                {orNone(p.bonus)}
              </td>
              <td className={`${t.number} ${s.detail}`} data-label="Taken off">
                {orNone(taken(p))}
              </td>
              <td className={`${t.number} ${s.net}`} data-label="Net pay">
                <strong className={s.pay}>{show(p.net)}</strong>
              </td>
              <td className={s.actions}>
                {draft && (
                  <Button kind="quiet" small onClick={() => onAdjust(p)}>
                    Adjust<span className="visually-hidden"> {p.name}’s pay</span>
                  </Button>
                )}
                <Link to={`/app/payroll/${p.month}/${p.personId}`}>
                  Payslip<span className="visually-hidden"> for {p.name}</span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td className={t.wide} />
            <td className={t.number} data-label="Base pay">
              {show(totals.base)}
            </td>
            <td className={t.number} data-label="Overtime">
              {show(totals.overtime)}
            </td>
            <td className={t.number} data-label="Stress allowance">
              {show(totals.allowance)}
            </td>
            <td className={t.number} data-label="Bonus">
              {show(totals.bonus)}
            </td>
            <td className={t.number} data-label="Taken off">
              {show(taken(totals))}
            </td>
            <td className={t.number} data-label="Net pay">
              {show(totals.net)}
            </td>
            <td className={t.wide} />
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
