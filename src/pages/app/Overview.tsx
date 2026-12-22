import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Band } from '../../components/Band'
import { Button, ButtonLink } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { MonthChart } from '../../components/MonthChart'
import { MonthPicker } from '../../components/MonthPicker'
import { PageHeader } from '../../components/PageHeader'
import { PersonCell } from '../../components/PersonCell'
import t from '../../components/Table.module.css'
import { TeamLoad } from '../../components/TeamLoad'
import { payslipsFor, totalsOf } from '../../engine/payroll'
import { emptyData } from '../../engine/sample'
import { bandOf, mainDriver, SIGNAL_INFO } from '../../engine/score'
import type { Payslip } from '../../engine/types'
import { money, moneyShort } from '../../lib/money'
import { monthLabel, monthName } from '../../lib/months'
import { useTweened } from '../../lib/motion'
import { toast } from '../../lib/toast'
import { chooseMonth, useMonth } from '../../store/month'
import { change, useData } from '../../store/store'
import s from './Overview.module.css'

export function Overview() {
  const data = useData()
  const { month, record, months } = useMonth()
  const { currency } = data.company

  const history = useMemo(
    () => months.map((key) => ({ month: key, totals: totalsOf(payslipsFor(data, key)) })),
    [data, months],
  )
  const payslips = useMemo(() => payslipsFor(data, month), [data, month])
  const at = months.indexOf(month)
  const totals = history[at].totals
  const before = history[at - 1]

  if (data.people.length === 0) return <Welcome />

  const { threshold } = payslips[0] ?? data.policy
  const over = payslips.filter((p) => p.score > p.threshold).sort((a, b) => b.score - a.score)
  const planned = new Set(data.reliefs.filter((r) => r.doneOn === null).map((r) => r.personId))
  const unplanned = over.filter((p) => !planned.has(p.personId)).length
  const recent = history.slice(Math.max(0, at - 5), at + 1)

  return (
    <>
      {data.sample && <SampleNotice />}
      <PageHeader
        title={monthLabel(month)}
        actions={
          <>
            <MonthPicker />
            <ButtonLink kind="primary" to="/app/payroll">
              {record.status === 'draft' ? 'Review payroll' : 'See payroll'}
            </ButtonLink>
          </>
        }
      >
        {summary(over.length, totals.people, threshold, unplanned)}
      </PageHeader>

      <TeamLoad payslips={payslips} />

      <dl className={s.figures}>
        <Figure
          label="Net pay"
          value={totals.net}
          before={before?.totals.net}
          since={before?.month}
          format={(value) => money(value, currency)}
        />
        <Figure
          label="Stress allowance"
          value={totals.allowance}
          before={before?.totals.allowance}
          since={before?.month}
          format={(value) => money(value, currency)}
        />
        <Figure
          label="Average score"
          value={Math.round(totals.averageScore)}
          before={before && Math.round(before.totals.averageScore)}
          since={before?.month}
          format={(value) => String(Math.round(value))}
        />
        <Figure
          label="Overtime"
          value={hoursOf(payslips)}
          before={before && hoursOf(payslipsFor(data, before.month))}
          since={before?.month}
          format={(value) => SIGNAL_INFO.overtime.describe(Math.round(value))}
        />
      </dl>

      <div className={s.columns}>
        <section aria-labelledby="over-title">
          <h2 id="over-title">Over the threshold</h2>
          {over.length === 0 ? (
            <p className={s.quiet}>Nobody scored above {threshold} this month.</p>
          ) : (
            <ul className={s.people}>
              {over.map((payslip) => (
                <OverRow
                  key={payslip.personId}
                  payslip={payslip}
                  planned={planned.has(payslip.personId)}
                />
              ))}
            </ul>
          )}
        </section>

        <div className={s.charts}>
          <MonthChart
            title="Average stress score"
            kind="line"
            points={recent.map((entry) => ({ month: entry.month, value: entry.totals.averageScore }))}
            selected={month}
            format={(value) => String(Math.round(value))}
            max={80}
            reference={{ value: threshold, label: `Allowance starts at ${threshold}` }}
            colour={(value) => `var(--${bandOf(value, threshold)})`}
          />
          <MonthChart
            title="Stress allowance paid"
            kind="bars"
            points={recent.map((entry) => ({ month: entry.month, value: entry.totals.allowance }))}
            selected={month}
            format={(value) => money(value, currency)}
            tick={(value) => moneyShort(value, currency)}
          />
        </div>
      </div>

      <Departments payslips={payslips} />
    </>
  )
}

function summary(over: number, people: number, threshold: number, unplanned: number): string {
  if (people === 0) return 'Nobody is on the team this month.'
  if (over === 0) return `Nobody is over the threshold of ${threshold}.`
  const first =
    people === 1
      ? `The one person on the team is over the threshold of ${threshold}.`
      : `${over} of ${people} people ${over === 1 ? 'is' : 'are'} over the threshold of ${threshold}.`
  if (over === 1) return `${first} There is ${unplanned ? 'no' : 'a'} relief plan${unplanned ? ' yet' : ''}.`
  if (unplanned === 0) return `${first} All of them have a relief plan.`
  if (unplanned === over) return `${first} None of them has a relief plan yet.`
  return `${first} ${unplanned} of them ${unplanned === 1 ? 'has' : 'have'} no relief plan yet.`
}

const hoursOf = (payslips: Payslip[]) => payslips.reduce((sum, p) => sum + p.readings.overtime, 0)

/** A headline number, with how far it moved since the month before. */
function Figure({
  label,
  value,
  before,
  since,
  format,
}: {
  label: string
  value: number
  before?: number
  since?: string
  format: (value: number) => string
}) {
  const shown = useTweened(value)
  const by = value - (before ?? value)
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {format(shown)}
        {since && (
          <small>
            {format(Math.abs(by)) === format(0)
              ? `Same as ${monthName(since)}`
              : `${format(Math.abs(by))} ${by > 0 ? 'more' : 'less'} than ${monthName(since)}`}
          </small>
        )}
      </dd>
    </div>
  )
}

function OverRow({ payslip, planned }: { payslip: Payslip; planned: boolean }) {
  const { currency } = useData().company
  const driver = mainDriver(payslip.parts)
  const value = driver && payslip.readings[driver.signal]
  return (
    <li>
      <PersonCell id={payslip.personId} name={payslip.name} parts={payslip.parts} size={48} />
      <p className={s.why}>
        {driver && value !== null && (
          <>Mostly from {SIGNAL_INFO[driver.signal].source(value)}. </>
        )}
        {planned ? (
          'Relief plan in place.'
        ) : (
          <Link to={`/app/people/${payslip.personId}?plan`}>
            Plan relief<span className="visually-hidden"> for {payslip.name}</span>
          </Link>
        )}
      </p>
      <p className={s.score}>
        <strong>{payslip.score}</strong>
        <Band score={payslip.score} threshold={payslip.threshold} />
      </p>
      <p className={s.amount}>+{money(payslip.allowance, currency)}</p>
    </li>
  )
}

function Departments({ payslips }: { payslips: Payslip[] }) {
  const { currency } = useData().company
  const rows = [...Map.groupBy(payslips, (p) => p.department)]
    .map(([name, group]) => ({ name, totals: totalsOf(group), threshold: group[0].threshold }))
    .sort((a, b) => b.totals.averageScore - a.totals.averageScore)
  if (rows.length < 2) return null
  return (
    <section className={s.departments} aria-labelledby="departments-title">
      <h2 id="departments-title">By department</h2>
      <table className={`${t.table} ${t.stacks}`}>
        <thead>
          <tr>
            <th>Department</th>
            <th className={s.meterColumn}>Average score</th>
            <th className={t.number}>People</th>
            <th className={t.number}>Over the threshold</th>
            <th className={t.number}>Stress allowance</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, totals, threshold }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td data-label="Average score">
                <span className={s.meter}>
                  <span>
                    <i
                      style={{
                        width: `${totals.averageScore}%`,
                        background: `var(--${bandOf(totals.averageScore, threshold)})`,
                      }}
                    />
                  </span>
                  {Math.round(totals.averageScore)}
                </span>
              </td>
              <td className={t.number} data-label="People">
                {totals.people}
              </td>
              <td className={t.number} data-label="Over the threshold">
                {totals.over}
              </td>
              <td className={t.number} data-label="Stress allowance">
                {money(totals.allowance, currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/** Clears the made-up team, after asking. */
function SampleNotice() {
  const [asking, setAsking] = useState(false)
  return (
    <div className={s.sample}>
      <p>This is a made-up team, so you can try everything safely.</p>
      <Button kind="outline" small onClick={() => setAsking(true)}>
        Start with my own team
      </Button>
      {asking && (
        <Dialog title="Start with your own team?" onClose={() => setAsking(false)}>
          <p>
            This clears the made-up people and their six months of payroll. You can bring them back
            later from Policy.
          </p>
          <DialogActions>
            <Button kind="quiet" onClick={() => setAsking(false)}>
              Keep the made-up team
            </Button>
            <Button
              kind="primary"
              onClick={() => {
                const undo = change(() => emptyData(new Date()))
                chooseMonth(null)
                setAsking(false)
                toast('Made-up team cleared', undo)
              }}
            >
              Clear and start
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </div>
  )
}

function Welcome() {
  return (
    <div className={s.welcome}>
      <h1>Add your first person</h1>
      <p>
        Once someone is on the team you can enter their hours, see their stress score and run a month
        of payroll.
      </p>
      <ButtonLink kind="primary" to="/app/people?add">
        Add a person
      </ButtonLink>
    </div>
  )
}
