import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Band } from '../../components/Band'
import { Button, ButtonLink } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { MonthChart } from '../../components/MonthChart'
import { MonthPicker } from '../../components/MonthPicker'
import { PressedDisc } from '../../components/PressedDisc'
import t from '../../components/Table.module.css'
import { payslipsFor } from '../../engine/payroll'
import { bandOf, CHECKIN_LABEL, mainDriver, SIGNAL_INFO } from '../../engine/score'
import { RELIEF_KINDS } from '../../engine/signals'
import type { AppData, Payslip, Person as PersonData } from '../../engine/types'
import { money } from '../../lib/money'
import { dayLabel, getToday, monthLabel, monthName } from '../../lib/months'
import { toast } from '../../lib/toast'
import { removeCheckin, removeRelief, saveRelief } from '../../store/actions'
import { useMonth } from '../../store/month'
import { change, useData } from '../../store/store'
import { NotFound } from '../NotFound'
import s from './Person.module.css'
import { PersonDialog } from './PersonDialog'
import { ReliefDialog } from './ReliefDialog'

export function Person() {
  const { id } = useParams()
  const data = useData()
  const { month, months } = useMonth()
  const person = data.people.find((p) => p.id === id)

  const history = useMemo(
    () => months.flatMap((key) => payslipsFor(data, key).find((p) => p.personId === id) ?? []),
    [data, months, id],
  )

  if (!person) {
    return (
      <NotFound title="This person isn’t on the team">
        <ButtonLink kind="primary" to="/app/people">
          See everyone
        </ButtonLink>
      </NotFound>
    )
  }

  const payslip = history.find((p) => p.month === month)
  const recent = history.slice(-12)

  return (
    <div className={s.person}>
      <title>{`${person.name}, Stress-Based Payroll`}</title>
      <Link to="/app/people" className={s.back}>
        <Icon name="left" />
        People
      </Link>

      <Top person={person} payslip={payslip} />

      {payslip && <Signals payslip={payslip} data={data} />}

      <div className={s.columns}>
        <section aria-labelledby="history-title">
          <h2 id="history-title">Score by month</h2>
          {recent.length === 0 ? (
            <p className={s.quiet}>Their first score appears in the first month they work.</p>
          ) : (
            <>
              <MonthChart
                title=""
                kind="line"
                points={recent.map((p) => ({ month: p.month, value: p.score }))}
                selected={month}
                format={(value) => String(Math.round(value))}
                max={100}
                reference={{
                  value: data.policy.threshold,
                  label: `Allowance starts at ${data.policy.threshold}`,
                }}
                colour={(value) => `var(--${bandOf(value, data.policy.threshold)})`}
                numbers={false}
              />
              <History payslips={recent.toReversed()} data={data} />
            </>
          )}
        </section>
        <div className={s.side}>
          <ReliefPlan person={person} payslip={payslip} data={data} />
          <Checkins person={person} month={month} data={data} />
        </div>
      </div>
    </div>
  )
}

function Top({ person, payslip }: { person: PersonData; payslip?: Payslip }) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const { month } = useMonth()
  const driver = payslip && mainDriver(payslip.parts)
  const job = [person.role, person.department].filter(Boolean).join(', ')
  const today = getToday()
  return (
    <header className={s.top}>
      <PressedDisc parts={payslip?.parts ?? []} of={person.id} />
      <div className={s.about}>
        <h1>{person.name}</h1>
        <p>
          {job}.{' '}
          {person.endDate
            ? `${person.endDate < today ? 'Left' : 'Leaves'} ${dayLabel(person.endDate)}.`
            : `${person.startDate > today ? 'Starts' : 'On the team since'} ${dayLabel(person.startDate)}.`}
        </p>
        {payslip ? (
          <div className={s.score}>
            <strong>{payslip.score}</strong>
            <p>
              <Band score={payslip.score} threshold={payslip.threshold} />
              {driver ? (
                <span>
                  {SIGNAL_INFO[driver.signal].label} {driver.signal === 'overtime' || driver.signal === 'workload' ? 'adds' : 'add'}{' '}
                  the most, {driver.points} of the {payslip.score} points.
                </span>
              ) : (
                <span>Nothing presses on the score yet.</span>
              )}
            </p>
          </div>
        ) : (
          <p className={s.away}>Not on the team in {monthLabel(month)}.</p>
        )}
        <div className={s.actions}>
          <MonthPicker />
          <ButtonLink to={`/app/check-in?person=${person.id}`}>Add a check-in</ButtonLink>
          <Button onClick={() => setEditing(true)}>Edit details</Button>
        </div>
      </div>
      {editing && (
        <PersonDialog
          person={person}
          onClose={() => setEditing(false)}
          onRemoved={() => navigate('/app/people', { replace: true })}
        />
      )}
    </header>
  )
}

function Signals({ payslip, data }: { payslip: Payslip; data: AppData }) {
  const { currency } = data.company
  return (
    <section className={s.signals} aria-labelledby="signals-title">
      <h2 id="signals-title">What made the score</h2>
      <div className={s.made}>
        <table className={`${t.table} ${t.stacks}`}>
          <thead>
            <tr>
              <th>Signal</th>
              <th>{monthName(payslip.month)}</th>
              <th>Counts in full at</th>
              <th className={s.pointsColumn}>Points</th>
            </tr>
          </thead>
          <tbody>
            {payslip.parts.map((part) => {
              const { label, describe } = SIGNAL_INFO[part.signal]
              const value = payslip.readings[part.signal]
              return (
                <tr key={part.signal}>
                  <th scope="row">{label}</th>
                  <td data-label={monthName(payslip.month)}>
                    {value === null ? <span className={t.muted}>None this month</span> : describe(value)}
                  </td>
                  <td data-label="Counts in full at">{describe(part.limit)}</td>
                  <td data-label="Points">
                    <span className={s.points}>
                      <span>
                        <i style={{ width: `${part.most ? (part.points / part.most) * 100 : 0}%` }} />
                      </span>
                      <span>
                        {part.points} of {Math.round(part.most)}
                      </span>
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <aside>
          <p>Stress allowance</p>
          <strong>{money(payslip.allowance, currency)}</strong>
          <p>
            {payslip.allowance > 0
              ? `${payslip.allowanceRate}% of base pay, for a score of ${payslip.score}.`
              : `It starts above a score of ${payslip.threshold}.`}
          </p>
          <ButtonLink small to={`/app/payroll/${payslip.month}/${payslip.personId}`}>
            Open the payslip
          </ButtonLink>
        </aside>
      </div>
    </section>
  )
}

function History({ payslips, data }: { payslips: Payslip[]; data: AppData }) {
  const { currency } = data.company
  return (
    <table className={`${t.table} ${t.stacks} ${s.history}`}>
      <thead>
        <tr>
          <th>Month</th>
          <th>Score</th>
          <th className={t.number}>Overtime</th>
          <th className={t.number}>Stress allowance</th>
          <th className={t.number}>Net pay</th>
        </tr>
      </thead>
      <tbody>
        {payslips.map((p) => (
          <tr key={p.month}>
            <th scope="row">
              <Link to={`/app/payroll/${p.month}/${p.personId}`}>{monthLabel(p.month)}</Link>
            </th>
            <td data-label="Score">
              <span className={s.pair}>
                {p.score}
                <Band score={p.score} threshold={p.threshold} />
              </span>
            </td>
            <td className={t.number} data-label="Overtime">
              {p.readings.overtime} h
            </td>
            <td className={t.number} data-label="Stress allowance">
              {money(p.allowance, currency)}
            </td>
            <td className={t.number} data-label="Net pay">
              {money(p.net, currency)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ReliefPlan({ person, payslip, data }: { person: PersonData; payslip?: Payslip; data: AppData }) {
  const [params, setParams] = useSearchParams()
  const planning = params.has('plan')
  const setPlanning = (open: boolean) =>
    setParams(open ? { plan: '' } : {}, { replace: true, preventScrollReset: true })
  const plans = data.reliefs
    .filter((relief) => relief.personId === person.id)
    .sort((a, b) => Number(a.doneOn !== null) - Number(b.doneOn !== null) || b.createdOn.localeCompare(a.createdOn))
  const open = plans.some((plan) => plan.doneOn === null)
  const over = payslip !== undefined && payslip.score > payslip.threshold

  return (
    <section aria-labelledby="relief-title">
      <h2 id="relief-title">Relief plan</h2>
      {!open && (
        <p className={s.quiet}>
          {over
            ? `${person.name.split(' ')[0]} is over the threshold and has no plan yet.`
            : 'Nothing is planned.'}
        </p>
      )}
      {plans.length > 0 && (
        <ul className={s.list}>
          {plans.map((plan) => (
            <li key={plan.id} data-done={plan.doneOn !== null}>
              <div>
                <strong>{RELIEF_KINDS[plan.kind]}</strong>
                {plan.note && <p>{plan.note}</p>}
                <small>
                  {plan.doneOn ? `Done ${dayLabel(plan.doneOn)}` : `Planned ${dayLabel(plan.createdOn)}`}
                </small>
              </div>
              {plan.doneOn === null && (
                <Button
                  small
                  onClick={() => {
                    const undo = change((now) =>
                      saveRelief(now, { ...plan, doneOn: getToday() }),
                    )
                    toast('Marked as done', undo)
                  }}
                >
                  Mark as done
                </Button>
              )}
              <RemoveButton
                label={`Remove “${RELIEF_KINDS[plan.kind]}”`}
                onClick={() => toast('Relief removed', change((now) => removeRelief(now, plan.id)))}
              />
            </li>
          ))}
        </ul>
      )}
      {payslip && (
        <Button kind={over && !open ? 'primary' : 'outline'} onClick={() => setPlanning(true)}>
          Plan relief
        </Button>
      )}
      {planning && payslip && <ReliefDialog payslip={payslip} onClose={() => setPlanning(false)} />}
    </section>
  )
}

function Checkins({ person, month, data }: { person: PersonData; month: string; data: AppData }) {
  const own = data.checkins
    .filter((checkin) => checkin.personId === person.id && checkin.day.startsWith(month))
    .sort((a, b) => b.day.localeCompare(a.day))
  const fixed = data.months[month].status === 'approved'
  return (
    <section aria-labelledby="checkins-title">
      <h2 id="checkins-title">Check-ins in {monthName(month)}</h2>
      {own.length === 0 ? (
        <p className={s.quiet}>None. The score uses the other three signals.</p>
      ) : (
        <ul className={s.list}>
          {own.map((checkin) => (
            <li key={checkin.id}>
              <div>
                <strong>
                  {CHECKIN_LABEL[checkin.value]}, {checkin.value} out of 5
                </strong>
                {checkin.note && <p>{checkin.note}</p>}
                <small>{dayLabel(checkin.day)}</small>
              </div>
              {!fixed && (
                <RemoveButton
                  label={`Remove the check-in from ${dayLabel(checkin.day)}`}
                  onClick={() =>
                    toast('Check-in removed', change((now) => removeCheckin(now, checkin.id)))
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={s.remove} aria-label={label} title={label} onClick={onClick}>
      <Icon name="close" />
    </button>
  )
}
