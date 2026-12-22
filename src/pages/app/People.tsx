import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Band } from '../../components/Band'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { PageHeader } from '../../components/PageHeader'
import { PersonCell } from '../../components/PersonCell'
import { Sparkline } from '../../components/Sparkline'
import t from '../../components/Table.module.css'
import { payslipsFor } from '../../engine/payroll'
import { BAND_LABEL, BANDS, bandOf } from '../../engine/score'
import type { Payslip, Person } from '../../engine/types'
import { money } from '../../lib/money'
import { dayLabel, getToday, monthName } from '../../lib/months'
import { useMonth } from '../../store/month'
import { useData } from '../../store/store'
import s from './People.module.css'
import { PersonDialog } from './PersonDialog'

interface Row {
  person: Person
  /** This month's payslip. Missing when they are not on the team this month. */
  payslip?: Payslip
  scores: number[]
}

const SORTS = {
  name: (a: Row, b: Row) => a.person.name.localeCompare(b.person.name),
  department: (a: Row, b: Row) => a.person.department.localeCompare(b.person.department),
  score: (a: Row, b: Row) => (a.payslip?.score ?? -1) - (b.payslip?.score ?? -1),
  pay: (a: Row, b: Row) => a.person.salary - b.person.salary,
}
type SortBy = keyof typeof SORTS

export function People() {
  const data = useData()
  const { month, months } = useMonth()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState<Person | null>(null)
  const today = getToday()

  // The filters live in the address, so going back to this page keeps them.
  const [search, setSearch] = useState(params.get('search') ?? '')
  const department = params.get('department') ?? ''
  const load = params.get('load') ?? ''
  const showLeft = params.has('left')
  const sortBy: SortBy = Object.hasOwn(SORTS, params.get('sort') ?? '')
    ? (params.get('sort') as SortBy)
    : 'score'
  const down = params.has('up') ? false : params.has('sort') ? params.has('down') : true

  const patch = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key)
      else next.set(key, value)
    }
    setParams(next, { replace: true, preventScrollReset: true, flushSync: true })
  }

  const rows = useMemo<Row[]>(() => {
    const recent = months.slice(0, months.indexOf(month) + 1).slice(-6)
    const byMonth = recent.map((key) => new Map(payslipsFor(data, key).map((p) => [p.personId, p])))
    return data.people.map((person) => ({
      person,
      payslip: byMonth.at(-1)!.get(person.id),
      scores: byMonth.flatMap((payslips) => payslips.get(person.id)?.score ?? []),
    }))
  }, [data, month, months])

  const hasLeft = (person: Person) => person.endDate !== null && person.endDate < today
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = rows
    .filter(({ person, payslip }) => {
      if (!showLeft && hasLeft(person)) return false
      if (department && person.department !== department) return false
      if (load && (!payslip || bandOf(payslip.score, payslip.threshold) !== load)) return false
      const text = `${person.name} ${person.role} ${person.department}`.toLowerCase()
      return words.every((word) => text.includes(word))
    })
    .sort((a, b) => SORTS[sortBy](a, b) * (down ? -1 : 1) || SORTS.name(a, b))

  const left = data.people.filter(hasLeft).length
  const departments = [...new Set(data.people.map((person) => person.department))].sort()
  const filtered = search !== '' || department !== '' || load !== ''

  const heading = (by: SortBy, label: ReactNode, number = false) => (
    <th
      aria-sort={sortBy === by ? (down ? 'descending' : 'ascending') : 'none'}
      className={number ? t.number : undefined}
    >
      <button
        type="button"
        className={t.sort}
        onClick={() => {
          const startsDown = by === 'score' || by === 'pay'
          const goDown = sortBy === by ? !down : startsDown
          patch({ sort: by, down: goDown ? '' : null, up: goDown ? null : '' })
        }}
      >
        {label}
        <Icon name="down" />
      </button>
    </th>
  )

  return (
    <>
      <PageHeader
        title="People"
        actions={
          <Button kind="primary" onClick={() => patch({ add: '' })}>
            <Icon name="plus" />
            Add a person
          </Button>
        }
      >
        {data.people.length - left} on the team{left > 0 && `, ${left} left`}. Scores are for{' '}
        {monthName(month)}.
      </PageHeader>

      {data.people.length > 0 && (
        <div className={s.filters}>
          <label className={s.search}>
            <Icon name="search" />
            <span className="visually-hidden">Search people</span>
            <input
              type="search"
              placeholder="Name, role or department"
              value={search}
              onChange={(event) => {
                setSearch(event.currentTarget.value)
                patch({ search: event.currentTarget.value || null })
              }}
            />
          </label>
          <select
            aria-label="Department"
            value={department}
            onChange={(event) => patch({ department: event.currentTarget.value || null })}
          >
            <option value="">All departments</option>
            {departments.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <select
            aria-label="Load"
            value={load}
            onChange={(event) => patch({ load: event.currentTarget.value || null })}
          >
            <option value="">Any load</option>
            {BANDS.map((band) => (
              <option key={band} value={band}>
                {BAND_LABEL[band]}
              </option>
            ))}
          </select>
          {left > 0 && (
            <label className={s.check}>
              <input
                type="checkbox"
                checked={showLeft}
                onChange={(event) => patch({ left: event.currentTarget.checked ? '' : null })}
              />
              Show people who left
            </label>
          )}
        </div>
      )}

      {shown.length > 0 ? (
        <div className={t.scroll}>
          <table className={`${t.table} ${t.stacks} ${s.table}`}>
            <thead>
              <tr>
                {heading('name', 'Name')}
                {heading('department', 'Department')}
                {heading('score', 'Score')}
                <th>Last six months</th>
                {heading('pay', 'Monthly pay', true)}
                <th>
                  <span className="visually-hidden">Edit</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ person, payslip, scores }) => (
                <tr key={person.id}>
                  <th scope="row">
                    <PersonCell
                      id={person.id}
                      name={person.name}
                      role={person.role}
                      parts={payslip?.parts ?? []}
                      size={44}
                    />
                  </th>
                  <td className={t.wide}>{person.department}</td>
                  <td data-label="Score" className={s.label}>
                    {payslip ? (
                      <span className={s.score}>
                        <strong>{payslip.score}</strong>
                        <Band score={payslip.score} threshold={payslip.threshold} />
                      </span>
                    ) : (
                      <span className={t.muted}>{whenAway(person, today)}</span>
                    )}
                  </td>
                  <td className={t.wide}>
                    <Sparkline scores={scores} threshold={payslip?.threshold ?? data.policy.threshold} />
                  </td>
                  <td className={`${t.number} ${s.secondary}`}>
                    {money(person.salary, data.company.currency)}
                  </td>
                  <td className={`${t.number} ${s.secondary} ${s.edit}`}>
                    <Button kind="quiet" small onClick={() => setEditing(person)}>
                      Edit<span className="visually-hidden"> {person.name}</span>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={s.empty}>
          {filtered ? (
            <>
              <p>Nobody matches these filters.</p>
              <Button
                onClick={() => {
                  setSearch('')
                  patch({ search: null, department: null, load: null })
                }}
              >
                Clear filters
              </Button>
            </>
          ) : (
            <p>Nobody is on the team yet. Add a person to start their first payslip.</p>
          )}
        </div>
      )}

      {params.has('add') && <PersonDialog onClose={() => patch({ add: null })} />}
      {editing && <PersonDialog person={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function whenAway(person: Person, today: string): string {
  if (person.endDate !== null && person.endDate < today) return `Left ${dayLabel(person.endDate)}`
  if (person.startDate > today) return `Starts ${dayLabel(person.startDate)}`
  return 'Not on the team this month'
}
