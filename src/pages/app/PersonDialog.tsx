import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { FieldRow, FieldStack, NumberField, TextField } from '../../components/Fields'
import type { Person } from '../../engine/types'
import { currencySymbol, toMoney, toUnits } from '../../lib/money'
import { dayIn, isDayKey } from '../../lib/months'
import { numberIn } from '../../lib/number'
import { useForm } from '../../lib/useForm'
import { toast } from '../../lib/toast'
import { hasBeenPaid, newId, removePerson, savePerson } from '../../store/actions'
import { useMonth } from '../../store/month'
import { change, useData } from '../../store/store'
import s from './PersonDialog.module.css'

const blank = { name: '', role: '', department: '', salary: '', taxRate: '', startDate: '', endDate: '' }
type Draft = typeof blank

function check(draft: Draft) {
  const problems: Partial<Record<keyof Draft, string>> = {}
  if (!draft.name.trim()) problems.name = 'Enter their name.'
  if (!draft.department.trim()) problems.department = 'Enter a department.'
  if (numberIn(draft.salary, 1, 1e9) === null) problems.salary = 'Enter an amount above zero.'
  if (numberIn(draft.taxRate, 0, 100) === null) problems.taxRate = 'Enter a number from 0 to 100.'
  if (!isDayKey(draft.startDate)) problems.startDate = 'Choose their first day.'
  if (draft.endDate && !isDayKey(draft.endDate)) problems.endDate = 'Choose a full date.'
  else if (draft.endDate && draft.endDate < draft.startDate) {
    problems.endDate = 'Choose their first day or a later one.'
  }
  return problems
}

/** Adds a person, or edits one. */
export function PersonDialog({
  person,
  onClose,
  onRemoved,
}: {
  person?: Person
  onClose: () => void
  onRemoved?: () => void
}) {
  const data = useData()
  const { month } = useMonth()
  const departments = [...new Set(data.people.map((p) => p.department))].sort()

  const { form, field } = useForm({
    start: person
      ? {
          ...person,
          salary: String(toUnits(person.salary)),
          taxRate: String(person.taxRate),
          endDate: person.endDate ?? '',
        }
      : { ...blank, taxRate: '10', startDate: dayIn(month, 1) },
    check,
    save(draft) {
      const saved: Person = {
        id: person?.id ?? newId(),
        name: draft.name.trim(),
        role: draft.role.trim(),
        department: draft.department.trim(),
        salary: toMoney(numberIn(draft.salary, 1, 1e9)!),
        taxRate: numberIn(draft.taxRate, 0, 100)!,
        startDate: draft.startDate,
        endDate: draft.endDate || null,
      }
      const undo = change((now) => savePerson(now, saved))
      onClose()
      toast(person ? `${saved.name} saved` : `${saved.name} added`, undo)
    },
  })

  return (
    <Dialog title={person ? `Edit ${person.name}` : 'Add a person'} onClose={onClose}>
      <form {...form}>
        <FieldStack>
          <TextField label="Full name" maxLength={80} {...field('name')} />
          <FieldRow>
            <TextField label="Role" maxLength={80} {...field('role')} />
            <TextField label="Department" list="departments" maxLength={60} {...field('department')} />
            <datalist id="departments">
              {departments.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </FieldRow>
          <FieldRow>
            <NumberField
              label="Monthly base pay"
              prefix={currencySymbol(data.company.currency)}
              {...field('salary')}
            />
            <NumberField
              label="Income tax"
              suffix="%"
              hint="A flat share of gross pay."
              {...field('taxRate')}
            />
          </FieldRow>
          <FieldRow>
            <TextField type="date" label="First day" {...field('startDate')} />
            {person && (
              <TextField
                type="date"
                label="Last day"
                hint="Leave it empty while they are on the team."
                {...field('endDate')}
              />
            )}
          </FieldRow>
        </FieldStack>
        <DialogActions>
          {person && !hasBeenPaid(data, person.id) && (
            <Button
              kind="quiet"
              className={s.remove}
              onClick={() => {
                const undo = change((now) => removePerson(now, person.id))
                onClose()
                onRemoved?.()
                toast(`${person.name} removed`, undo)
              }}
            >
              Remove
            </Button>
          )}
          <Button kind="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button kind="primary" type="submit">
            {person ? 'Save' : 'Add person'}
          </Button>
        </DialogActions>
        {person && hasBeenPaid(data, person.id) && !person.endDate && (
          <p className={s.note}>
            Someone who has been paid stays on record. When they leave, give them a last day instead of
            removing them.
          </p>
        )}
      </form>
    </Dialog>
  )
}
