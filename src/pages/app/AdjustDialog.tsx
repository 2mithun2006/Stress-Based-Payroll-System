import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { FieldRow, FieldStack, NumberField, TextField } from '../../components/Fields'
import { calculatePayslip } from '../../engine/payroll'
import type { Adjustment, Payslip } from '../../engine/types'
import { currencySymbol, moneyExact, toMoney, toUnits } from '../../lib/money'
import { numberIn } from '../../lib/number'
import { useForm } from '../../lib/useForm'
import { toast } from '../../lib/toast'
import { setAdjustment } from '../../store/actions'
import { change, useData } from '../../store/store'
import s from './AdjustDialog.module.css'

/** An empty amount means nothing. */
const amount = (text: string) => (text.trim() === '' ? 0 : numberIn(text, 0, 1e9))

/** Adds a one-off bonus or deduction to a draft payslip. */
export function AdjustDialog({ payslip, onClose }: { payslip: Payslip; onClose: () => void }) {
  const data = useData()
  const { currency } = data.company
  const { month, personId, name, readings } = payslip
  const person = data.people.find((p) => p.id === personId)!

  const netWith = (adjustment: Adjustment) =>
    calculatePayslip({ person, month, readings, adjustment, policy: data.policy }).net

  const { form, field, values } = useForm({
    start: {
      bonus: payslip.bonus ? String(toUnits(payslip.bonus)) : '',
      deduction: payslip.deduction ? String(toUnits(payslip.deduction)) : '',
      note: payslip.note,
    },
    check(draft) {
      const bonus = amount(draft.bonus)
      const deduction = amount(draft.deduction)
      if (bonus === null) return { bonus: 'Enter an amount, or leave it empty.' }
      if (deduction === null) return { deduction: 'Enter an amount, or leave it empty.' }
      const most = netWith({ bonus: toMoney(bonus), deduction: 0, note: '' })
      if (toMoney(deduction) > most) {
        return { deduction: `Take off ${moneyExact(most, currency)} or less, so net pay doesn’t go below zero.` }
      }
      return {}
    },
    save(draft) {
      const undo = change((now) =>
        setAdjustment(now, month, personId, {
          bonus: toMoney(amount(draft.bonus)!),
          deduction: toMoney(amount(draft.deduction)!),
          note: draft.note.trim(),
        }),
      )
      onClose()
      toast(`${name}’s payslip updated`, undo)
    },
  })

  const net = netWith({
    bonus: toMoney(amount(values.bonus) ?? 0),
    deduction: toMoney(amount(values.deduction) ?? 0),
    note: '',
  })
  const symbol = currencySymbol(currency)

  return (
    <Dialog title={`Adjust ${name}’s pay`} onClose={onClose}>
      <form {...form}>
        <FieldStack>
          <FieldRow>
            <NumberField label="Bonus" prefix={symbol} {...field('bonus')} />
            <NumberField label="Deduction" prefix={symbol} {...field('deduction')} />
          </FieldRow>
          <TextField label="Note" hint="Shown on the payslip." maxLength={200} {...field('note')} />
        </FieldStack>
        <p className={s.net}>
          Net pay <strong>{moneyExact(net, currency)}</strong>
        </p>
        <DialogActions>
          <Button kind="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button kind="primary" type="submit">
            Save
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
