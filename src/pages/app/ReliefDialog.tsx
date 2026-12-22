import { useState } from 'react'
import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { TextField } from '../../components/Fields'
import { LoadDisc } from '../../components/LoadDisc'
import { readingsWithRelief, stressScore } from '../../engine/score'
import { RELIEF_KINDS, type ReliefKind } from '../../engine/signals'
import type { Payslip, Readings } from '../../engine/types'
import { getToday } from '../../lib/months'
import { toast } from '../../lib/toast'
import { newId, saveRelief } from '../../store/actions'
import { change, useData } from '../../store/store'
import s from './ReliefDialog.module.css'

/** Picks what will change for someone, showing what each choice would do to their score. */
export function ReliefDialog({ payslip, onClose }: { payslip: Payslip; onClose: () => void }) {
  const { policy } = useData()
  const { readings, name, personId } = payslip
  const options = (Object.keys(RELIEF_KINDS) as ReliefKind[])
    .map((kind) => {
      const after = readingsWithRelief(readings, kind)
      return { kind, after, ...stressScore(after, policy) }
    })
    .sort((a, b) => a.score - b.score)
  const [kind, setKind] = useState(options[0].kind)
  const [note, setNote] = useState('')

  return (
    <Dialog title={`Plan relief for ${name.split(' ')[0]}`} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const undo = change((data) =>
            saveRelief(data, {
              id: newId(),
              personId,
              kind,
              note: note.trim(),
              createdOn: getToday(),
              doneOn: null,
            }),
          )
          onClose()
          toast(`Relief planned for ${name}`, undo)
        }}
      >
        <fieldset className={s.options}>
          <legend>What will change?</legend>
          {options.map((option) => (
            <label key={option.kind}>
              <input
                type="radio"
                name="kind"
                checked={kind === option.kind}
                onChange={() => setKind(option.kind)}
              />
              <LoadDisc parts={option.parts} size={44} />
              <span>
                {RELIEF_KINDS[option.kind]}
                <small>{effect(option.kind, readings, option.after, option.score)}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <TextField
          label="Note"
          hint="Who will do it, and by when."
          maxLength={200}
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
        />
        <DialogActions>
          <Button kind="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button kind="primary" type="submit">
            Plan relief
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function effect(kind: ReliefKind, before: Readings, after: Readings, score: number): string {
  const whole = (value: number) => Math.round(value * 10) / 10
  switch (kind) {
    case 'overtime':
      if (before.overtime === 0) return 'There is no overtime this month.'
      return `At ${whole(after.overtime)} hours, half of this month’s, the score is ${score}.`
    case 'nights':
      if (before.nights === 0) return 'There are no night shifts this month.'
      return `At ${after.nights} ${after.nights === 1 ? 'shift' : 'shifts'} instead of ${before.nights}, the score is ${score}.`
    case 'tasks':
      if (before.workload <= 100) return 'The workload is within capacity this month.'
      return `At ${whole(after.workload)}% of capacity instead of ${before.workload}%, the score is ${score}.`
    case 'recovery':
      return 'A paid day off. The score stays the same.'
    case 'talk':
      return 'Find out what is behind it before changing anything.'
  }
}
