import { useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { Band } from '../../components/Band'
import { Button, ButtonLink } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { Icon } from '../../components/Icon'
import { MonthPicker } from '../../components/MonthPicker'
import { PageHeader } from '../../components/PageHeader'
import { PersonCell } from '../../components/PersonCell'
import t from '../../components/Table.module.css'
import { EMPTY_ENTRY, payslipsFor } from '../../engine/payroll'
import {
  ENTRY_LIMITS,
  readTimesheet,
  writeTimesheet,
  type EntryKey,
  type TimesheetFile,
} from '../../engine/timesheet'
import type { Entry, Payslip } from '../../engine/types'
import { download } from '../../lib/download'
import { money } from '../../lib/money'
import { monthLabel, monthName } from '../../lib/months'
import { numberIn } from '../../lib/number'
import { toast } from '../../lib/toast'
import { setEntries } from '../../store/actions'
import { useMonth } from '../../store/month'
import { change, getData, useData } from '../../store/store'
import s from './Timesheet.module.css'

const COLUMNS: { key: EntryKey; label: string }[] = [
  { key: 'overtime', label: 'Overtime, hours' },
  { key: 'nights', label: 'Night shifts' },
  { key: 'workload', label: 'Workload, %' },
]

export function Timesheet() {
  const data = useData()
  const { month, record } = useMonth()
  const [file, setFile] = useState<(TimesheetFile & { name: string }) | null>(null)
  const chooser = useRef<HTMLInputElement>(null)
  const fixed = record.status === 'approved'
  const { currency } = data.company
  const payslips = payslipsFor(data, month).toSorted(
    (a, b) => a.department.localeCompare(b.department) || a.name.localeCompare(b.name),
  )
  const onTeam = new Set(payslips.map((p) => p.personId))
  const people = data.people.filter((person) => onTeam.has(person.id))

  const read = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const chosen = input.files?.[0]
    if (!chosen) return
    const text = await chosen.text()
    input.value = ''
    setFile({ name: chosen.name, ...readTimesheet(text, people, record.entries) })
  }

  return (
    <>
      <PageHeader
        title="Timesheet"
        actions={
          <>
            <MonthPicker />
            {!fixed && (
              <Button onClick={() => chooser.current!.click()}>
                <Icon name="upload" />
                Import CSV
              </Button>
            )}
            <Button
              onClick={() => {
                const entries = Object.fromEntries(payslips.map((p) => [p.personId, p.readings]))
                download(`timesheet-${month}.csv`, writeTimesheet(people, entries), 'text/csv')
              }}
              disabled={people.length === 0}
            >
              <Icon name="download" />
              Download CSV
            </Button>
          </>
        }
      >
        {fixed
          ? `${monthLabel(month)} is approved, so its hours can’t change. You can reopen it from Payroll.`
          : 'Scores and allowances follow as you type. Press Enter to move down the column.'}
      </PageHeader>
      <input ref={chooser} type="file" accept=".csv,text/csv,text/plain" hidden onChange={read} />

      {payslips.length === 0 ? (
        <div className={s.empty}>
          <p>Nobody is on the team in {monthLabel(month)}.</p>
          <ButtonLink kind="primary" to="/app/people?add">
            Add a person
          </ButtonLink>
        </div>
      ) : (
        <div className={t.scroll}>
          <table
            key={month}
            className={`${t.table} ${t.stacks} ${s.table}`}
            onKeyDown={moveBetweenRows}
          >
            <thead>
              <tr>
                <th>Name</th>
                {COLUMNS.map((column) => (
                  <th key={column.key} className={t.number}>
                    {column.label}
                  </th>
                ))}
                <th className={t.number}>Check-ins</th>
                <th className={s.scoreColumn}>Score</th>
                <th className={t.number}>Stress allowance</th>
              </tr>
            </thead>
            <tbody>
              {payslips.map((payslip) => (
                <Row
                  key={payslip.personId}
                  payslip={payslip}
                  fixed={fixed}
                  allowance={money(payslip.allowance, currency)}
                  onEntry={(patch) => {
                    const { entries } = getData().months[month]
                    const entry = { ...(entries[payslip.personId] ?? EMPTY_ENTRY), ...patch }
                    change((now) => setEntries(now, month, { [payslip.personId]: entry }))
                  }}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {file && (
        <ImportDialog
          file={file}
          month={monthName(month)}
          onClose={() => setFile(null)}
          onImport={() => {
            const count = Object.keys(file.entries).length
            const undo = change((now) => setEntries(now, month, file.entries))
            setFile(null)
            toast(`${count} ${count === 1 ? 'person' : 'people'} updated`, undo)
          }}
        />
      )}
    </>
  )
}

function Row({
  payslip,
  fixed,
  allowance,
  onEntry,
}: {
  payslip: Payslip
  fixed: boolean
  allowance: string
  onEntry: (patch: Partial<Entry>) => void
}) {
  const { readings, name } = payslip
  return (
    <tr>
      <th scope="row">
        <PersonCell
          id={payslip.personId}
          name={name}
          role={payslip.department}
          parts={payslip.parts}
          size={40}
        />
      </th>
      {COLUMNS.map((column) => (
        <td key={column.key} className={t.number} data-kind="entry" data-label={column.label}>
          {fixed ? (
            readings[column.key]
          ) : (
            <NumberCell
              label={`${column.label}, for ${name}`}
              column={column.key}
              value={readings[column.key]}
              onChange={(value) => onEntry({ [column.key]: value })}
            />
          )}
        </td>
      ))}
      <td className={t.number} data-kind="worked-out" data-label="Check-ins">
        {readings.checkin === null ? (
          <span className={t.muted}>None</span>
        ) : (
          `${Math.round(readings.checkin * 10) / 10} out of 5`
        )}
      </td>
      <td data-label="Score">
        <span className={s.score}>
          <strong>{payslip.score}</strong>
          <Band score={payslip.score} threshold={payslip.threshold} />
        </span>
      </td>
      <td className={t.number} data-kind="worked-out" data-label="Stress allowance">
        {payslip.allowance > 0 ? allowance : <span className={t.muted}>None</span>}
      </td>
    </tr>
  )
}

/**
 * A number in the sheet. It counts as soon as it makes sense. While it doesn't,
 * the number from before stays in use and the cell says what it needs.
 */
function NumberCell({
  label,
  column,
  value,
  onChange,
}: {
  label: string
  column: EntryKey
  value: number
  onChange: (value: number) => void
}) {
  const [typed, setTyped] = useState<string | null>(null)
  const before = useRef(value)
  const { max, whole, say } = ENTRY_LIMITS[column]
  const wrong = typed !== null && numberIn(typed, 0, max, whole) === null
  return (
    <span className={s.cell}>
      <input
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        aria-invalid={wrong || undefined}
        data-column={column}
        value={typed ?? value}
        onFocus={(event) => {
          if (!wrong) before.current = value
          event.currentTarget.select()
        }}
        onChange={(event) => {
          const text = event.currentTarget.value
          setTyped(text)
          onChange(numberIn(text, 0, max, whole) ?? before.current)
        }}
        onBlur={() => {
          if (!wrong) setTyped(null)
        }}
      />
      {wrong && <span role="alert">Enter {say}</span>}
    </span>
  )
}

function moveBetweenRows(event: KeyboardEvent<HTMLTableElement>) {
  const from = event.target as HTMLInputElement
  const { column } = from.dataset
  if (!column) return
  const by =
    event.key === 'ArrowDown' || (event.key === 'Enter' && !event.shiftKey)
      ? 1
      : event.key === 'ArrowUp' || event.key === 'Enter'
        ? -1
        : 0
  if (by === 0) return
  event.preventDefault()
  const cells = [
    ...event.currentTarget.querySelectorAll<HTMLInputElement>(`input[data-column="${column}"]`),
  ]
  cells[cells.indexOf(from) + by]?.focus()
}

function ImportDialog({
  file,
  month,
  onClose,
  onImport,
}: {
  file: TimesheetFile & { name: string }
  month: string
  onClose: () => void
  onImport: () => void
}) {
  const count = Object.keys(file.entries).length
  const people = `${count} ${count === 1 ? 'person' : 'people'}`
  return (
    <Dialog title={count > 0 ? `Update ${people} from this file?` : 'Nothing to import'} onClose={onClose}>
      <p>
        {count > 0
          ? `${file.name} replaces their ${month} numbers.`
          : `No row in ${file.name} could be used.`}
      </p>
      {file.problems.length > 0 && (
        <div className={s.problems}>
          {count > 0 && <h3>Skipped</h3>}
          <ul>
            {file.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}
      <DialogActions>
        <Button kind="outline" onClick={onClose}>
          {count > 0 ? 'Cancel' : 'Close'}
        </Button>
        {count > 0 && (
          <Button kind="primary" onClick={onImport}>
            Update {people}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
