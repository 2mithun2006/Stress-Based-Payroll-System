import { useRef, useState, type ChangeEvent } from 'react'
import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { Icon } from '../../components/Icon'
import { emptyData, sampleData } from '../../engine/sample'
import type { AppData } from '../../engine/types'
import { download } from '../../lib/download'
import { getToday, monthLabel } from '../../lib/months'
import { toast } from '../../lib/toast'
import { latestMonth } from '../../store/actions'
import { chooseMonth } from '../../store/month'
import { change, readBackup } from '../../store/store'
import s from './Policy.module.css'

interface Question {
  title: string
  text: string
  action?: { label: string; data: AppData; done: string }
}

/** Backup, restore, and starting over. Each one asks first and can be undone. */
export function DataSection({ data }: { data: AppData }) {
  const [question, setQuestion] = useState<Question | null>(null)
  const chooser = useRef<HTMLInputElement>(null)

  const restore = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    const backup = readBackup(await file.text())
    input.value = ''
    setQuestion(
      backup
        ? {
            title: 'Restore this backup?',
            text: `It has ${count(backup.people.length, 'person', 'people')} and ${count(Object.keys(backup.months).length, 'month', 'months')}, up to ${monthLabel(latestMonth(backup))}. It replaces everything here now.`,
            action: { label: 'Restore', data: backup, done: 'Backup restored' },
          }
        : {
            title: 'This file can’t be restored',
            text: `${file.name} isn’t a backup from this page, or part of it is missing. Choose a .json file that you downloaded here.`,
          },
    )
  }

  return (
    <section className={s.section} aria-labelledby="data-title">
      <div className={s.about}>
        <h2 id="data-title">Your data</h2>
        <p>
          It is stored in this browser only, and is not sent anywhere. Download a backup before you
          clear the browser or move to another one.
        </p>
      </div>
      <div className={s.data}>
        <Button
          onClick={() =>
            download(
              `stress-payroll-${getToday()}.json`,
              JSON.stringify(data, null, 2),
              'application/json',
            )
          }
        >
          <Icon name="download" />
          Download a backup
        </Button>
        <Button onClick={() => chooser.current!.click()}>
          <Icon name="upload" />
          Restore a backup
        </Button>
        <input ref={chooser} type="file" accept=".json,application/json" hidden onChange={restore} />
        <Button
          onClick={() =>
            setQuestion({
              title: 'Bring back the made-up team?',
              text: 'It replaces everything here now with the made-up people and their six months.',
              action: {
                label: 'Bring back',
                data: sampleData(new Date()),
                done: 'Made-up team is back',
              },
            })
          }
        >
          Bring back the made-up team
        </Button>
        <Button
          onClick={() =>
            setQuestion({
              title: 'Clear everything?',
              text: 'It removes every person, month, check-in and payslip from this browser. Download a backup first if you may need them.',
              action: { label: 'Clear everything', data: emptyData(new Date()), done: 'Everything cleared' },
            })
          }
        >
          Clear everything
        </Button>
      </div>
      {question && (
        <Dialog title={question.title} onClose={() => setQuestion(null)}>
          <p>{question.text}</p>
          <DialogActions>
            <Button onClick={() => setQuestion(null)}>{question.action ? 'Cancel' : 'Close'}</Button>
            {question.action && (
              <Button
                kind="primary"
                onClick={() => {
                  const { data: next, done } = question.action!
                  const undo = change(() => next)
                  chooseMonth(null)
                  setQuestion(null)
                  toast(done, undo)
                }}
              >
                {question.action.label}
              </Button>
            )}
          </DialogActions>
        </Dialog>
      )}
    </section>
  )
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
