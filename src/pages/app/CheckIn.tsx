import { Link, useSearchParams } from 'react-router'
import { Band } from '../../components/Band'
import { Button, ButtonLink } from '../../components/Button'
import { SelectField, TextAreaField } from '../../components/Fields'
import { LoadDisc } from '../../components/LoadDisc'
import { PageHeader } from '../../components/PageHeader'
import { PressedDisc } from '../../components/PressedDisc'
import { payslipsFor } from '../../engine/payroll'
import { CHECKIN_LABEL } from '../../engine/score'
import { SIGNALS } from '../../engine/signals'
import type { AppData, Person } from '../../engine/types'
import { dayLabel, getToday, monthName, monthOf } from '../../lib/months'
import { useForm } from '../../lib/useForm'
import { toast } from '../../lib/toast'
import { addCheckin, newId } from '../../store/actions'
import { change, useData } from '../../store/store'
import s from './CheckIn.module.css'

const VALUES = [1, 2, 3, 4, 5]

export function CheckIn() {
  const data = useData()
  const [params, setParams] = useSearchParams()
  const today = getToday()
  const team = data.people
    .filter((p) => p.startDate <= today && (p.endDate === null || p.endDate >= today))
    .sort((a, b) => a.name.localeCompare(b.name))
  const person = team.find((p) => p.id === params.get('person'))

  const { form, field, values, set, problems } = useForm({
    start: { value: '', note: '' },
    check: (draft) => ({
      ...(!person && { person: 'Choose who is checking in.' }),
      ...(!draft.value && { value: 'Pick the one that is closest.' }),
    }),
    save(draft) {
      const checkin = {
        id: newId(),
        personId: person!.id,
        day: today,
        value: Number(draft.value),
        note: draft.note.trim(),
      }
      const undo = change((now) => addCheckin(now, checkin))
      set({ value: '', note: '' })
      toast(`Check-in saved for ${person!.name}`, undo)
    },
  })
  const picked = Number(values.value) || null
  const wrong = problems.value

  if (team.length === 0) {
    return (
      <PageHeader title="Check-in" actions={<ButtonLink kind="primary" to="/app/people?add">Add a person</ButtonLink>}>
        Nobody is on the team today.
      </PageHeader>
    )
  }

  return (
    <div className={s.page}>
      <form {...form} className={s.form}>
        <PageHeader title="How heavy was this week?">
          One answer a week. It counts towards this month’s score.
        </PageHeader>
        <SelectField
          label="Who is checking in"
          value={person?.id ?? ''}
          error={problems.person}
          onChange={(event) =>
            setParams({ person: event.currentTarget.value }, { replace: true, preventScrollReset: true })
          }
        >
          <option value="" disabled>
            Choose a name
          </option>
          {team.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectField>

        <fieldset className={s.values} aria-describedby={wrong ? 'value-note' : undefined}>
          <legend className="visually-hidden">How heavy was this week?</legend>
          {VALUES.map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="value"
                value={value}
                checked={picked === value}
                aria-invalid={wrong ? true : undefined}
                onChange={() => set({ value: String(value) })}
              />
              <span className={s.disc}>
                <LoadDisc
                  size={76}
                  parts={SIGNALS.map((signal) => ({ signal, points: (value - 1) * 6 }))}
                />
              </span>
              <span className={s.word} style={{ fontWeight: 320 + value * 80 }}>
                {CHECKIN_LABEL[value]}
              </span>
            </label>
          ))}
        </fieldset>
        {wrong && (
          <p id="value-note" className={s.wrong}>
            {wrong}
          </p>
        )}

        <TextAreaField
          label="Anything to add?"
          hint="Optional. Anyone who can open this dashboard can read it."
          maxLength={280}
          {...field('note')}
        />
        <Button kind="primary" type="submit">
          Save check-in
        </Button>
      </form>

      <Effect person={person} picked={picked} today={today} data={data} />
    </div>
  )
}

/** What this check-in would do to the person's score this month. */
function Effect({
  person,
  picked,
  today,
  data,
}: {
  person?: Person
  picked: number | null
  today: string
  data: AppData
}) {
  const month = monthOf(today)
  const record = data.months[month]
  if (!person) {
    return (
      <aside className={s.effect}>
        <PressedDisc parts={[]} />
        <p>Choose a name to see where their score stands.</p>
      </aside>
    )
  }
  const slip = (from: AppData) => payslipsFor(from, month).find((p) => p.personId === person.id)
  const now = slip(data)
  const after =
    picked && now
      ? slip(addCheckin(data, { id: 'preview', personId: person.id, day: today, value: picked, note: '' }))
      : now
  const own = data.checkins
    .filter((checkin) => checkin.personId === person.id && checkin.day.startsWith(month))
    .sort((a, b) => b.day.localeCompare(a.day))
  const first = person.name.split(' ')[0]

  return (
    <aside className={s.effect} aria-live="polite">
      <PressedDisc parts={after?.parts ?? []} of={person.id} />
      {!record && (
        <p>
          {monthName(month)} hasn’t been started in <Link to="/app/payroll">Payroll</Link>. The
          check-in is kept, and counts once it is.
        </p>
      )}
      {record?.status === 'approved' && (
        <p>
          {monthName(month)} is already approved, so this check-in is kept but won’t change{' '}
          {first}’s payslip.
        </p>
      )}
      {record?.status === 'draft' && now && after && (
        <p className={s.score}>
          <strong>{after.score}</strong>
          <span>
            <Band score={after.score} threshold={after.threshold} />
            {!picked && `${first}’s score so far in ${monthName(month)}.`}
            {picked && after.score === now.score && 'This answer leaves the score where it is.'}
            {picked && after.score !== now.score && `This answer moves the score from ${now.score}.`}
          </span>
        </p>
      )}
      {own.length > 0 && (
        <div className={s.earlier}>
          <h2>Earlier in {monthName(month)}</h2>
          <ul>
            {own.map((checkin) => (
              <li key={checkin.id}>
                <span>{dayLabel(checkin.day)}</span>
                <strong>{CHECKIN_LABEL[checkin.value]}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  )
}
