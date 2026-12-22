import { useEffect, useMemo } from 'react'
import { useBlocker } from 'react-router'
import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { FieldRow, NumberField, SelectField, TextField } from '../../components/Fields'
import { PageHeader } from '../../components/PageHeader'
import { PayCurve } from '../../components/PayCurve'
import { Slider } from '../../components/Slider'
import { payslipsFor, totalsOf } from '../../engine/payroll'
import { SIGNAL_INFO } from '../../engine/score'
import { type Signal, SIGNALS } from '../../engine/signals'
import type { AppData, Policy as PolicyData } from '../../engine/types'
import { CURRENCIES, money, type Currency } from '../../lib/money'
import { monthLabel, monthName } from '../../lib/months'
import { numberIn } from '../../lib/number'
import { useForm } from '../../lib/useForm'
import { toast } from '../../lib/toast'
import { latestMonth, saveCompany, savePolicy } from '../../store/actions'
import { change, useData } from '../../store/store'
import { DataSection } from './DataSection'
import s from './Policy.module.css'

type LimitKey = `${Signal}Limit`
type WeightKey = `${Signal}Weight`
type Draft = Record<
  | LimitKey
  | WeightKey
  | 'threshold'
  | 'ceiling'
  | 'overtimeRate'
  | 'monthlyHours'
  | 'providentFund'
  | 'company'
  | 'currency',
  string
>

/** The range each limit can take. It has to sit above where the signal starts to count. */
const LIMITS: Record<Signal, { min: number; max: number; whole: boolean }> = {
  overtime: { min: 1, max: 300, whole: false },
  nights: { min: 1, max: 31, whole: true },
  workload: { min: 101, max: 400, whole: false },
  checkin: { min: 2, max: 5, whole: false },
}

function toDraft({ policy, company }: AppData): Draft {
  const signals = SIGNALS.flatMap((signal) => [
    [`${signal}Weight`, String(policy.signals[signal].weight)],
    [`${signal}Limit`, String(policy.signals[signal].limit)],
  ])
  return {
    ...(Object.fromEntries(signals) as Record<LimitKey | WeightKey, string>),
    threshold: String(policy.threshold),
    ceiling: String(policy.ceiling),
    overtimeRate: String(policy.overtimeRate),
    monthlyHours: String(policy.monthlyHours),
    providentFund: String(policy.providentFund),
    company: company.name,
    currency: company.currency,
  }
}

function check(draft: Draft) {
  const problems: Partial<Record<keyof Draft, string>> = {}
  const need = (key: keyof Draft, min: number, max: number, whole = false) => {
    if (numberIn(draft[key], min, max, whole) === null) {
      problems[key] = `Enter a ${whole ? 'whole ' : ''}number from ${min} to ${max}.`
    }
  }
  for (const signal of SIGNALS) {
    const { min, max, whole } = LIMITS[signal]
    need(`${signal}Limit`, min, max, whole)
  }
  need('threshold', 0, 95, true)
  need('ceiling', 0, 60)
  need('overtimeRate', 1, 5)
  need('monthlyHours', 1, 744)
  need('providentFund', 0, 100)
  if (SIGNALS.every((signal) => Number(draft[`${signal}Weight`]) === 0)) {
    problems.overtimeWeight = 'At least one signal has to count towards the score.'
  }
  if (!draft.company.trim()) problems.company = 'Enter a name for the payslips.'
  return problems
}

/** The policy in the draft. Where a number can't be read yet, the saved one stands in. */
function toPolicy(draft: Draft, saved: PolicyData): PolicyData {
  const wrong = check(draft)
  const read = (key: keyof Draft, instead: number) => (wrong[key] ? instead : numberIn(draft[key], 0, 1000)!)
  const signals = Object.fromEntries(
    SIGNALS.map((signal) => [
      signal,
      {
        weight: Number(draft[`${signal}Weight`]),
        limit: read(`${signal}Limit`, saved.signals[signal].limit),
      },
    ]),
  ) as PolicyData['signals']
  return {
    signals,
    threshold: read('threshold', saved.threshold),
    ceiling: read('ceiling', saved.ceiling),
    overtimeRate: read('overtimeRate', saved.overtimeRate),
    monthlyHours: read('monthlyHours', saved.monthlyHours),
    providentFund: read('providentFund', saved.providentFund),
  }
}

export function Policy() {
  const data = useData()
  // Starting again from the data also drops the draft after an undo or a restore.
  const saved = JSON.stringify([data.policy, data.company])
  return (
    <>
      <PageHeader title="Policy">
        How load becomes a score, and how the score becomes pay. Approved months keep the policy they
        were approved with.
      </PageHeader>
      <PolicyForm key={saved} data={data} />
      <DataSection data={data} />
    </>
  )
}

function PolicyForm({ data }: { data: AppData }) {
  const start = useMemo(() => toDraft(data), [data])
  const { form, field, values, set, problems } = useForm({
    start,
    check,
    save(draft) {
      const undo = change((now) =>
        saveCompany(savePolicy(now, toPolicy(draft, now.policy)), {
          name: draft.company.trim(),
          currency: draft.currency as Currency,
        }),
      )
      toast('Policy saved', undo)
    },
  })
  const policy = toPolicy(values, data.policy)
  const dirty = JSON.stringify(values) !== JSON.stringify(start)
  const totalWeight = SIGNALS.reduce((sum, signal) => sum + policy.signals[signal].weight, 0)

  return (
    <form {...form}>
      <section className={s.section} aria-labelledby="score-title">
        <div className={s.about}>
          <h2 id="score-title">The score</h2>
          <p>
            Each signal adds points as it nears its limit, up to its share of 100. Someone with no
            check-in is scored on the other three.
          </p>
          {problems.overtimeWeight && <p className={s.wrong}>{problems.overtimeWeight}</p>}
        </div>
        <div className={s.signals}>
          {SIGNALS.map((signal) => {
            const { label, unit } = SIGNAL_INFO[signal]
            const share = totalWeight ? (policy.signals[signal].weight / totalWeight) * 100 : 0
            return (
              <div key={signal}>
                <Slider
                  label={label}
                  value={policy.signals[signal].weight}
                  min={0}
                  max={60}
                  step={5}
                  format={() => `up to ${Math.round(share)} points`}
                  onChange={(weight) => set({ [`${signal}Weight`]: String(weight) })}
                />
                <NumberField label="Counts in full at" suffix={unit} {...field(`${signal}Limit`)} />
              </div>
            )
          })}
        </div>
      </section>

      <section className={s.section} aria-labelledby="allowance-title">
        <div className={s.about}>
          <h2 id="allowance-title">The stress allowance</h2>
          <p>Drag either end of the line, or type the numbers.</p>
          <div className={s.pair}>
            <NumberField label="Starts above a score of" {...field('threshold')} />
            <NumberField
              label="Most it can add"
              suffix="% of base pay"
              hint="Reached at a score of 100."
              {...field('ceiling')}
            />
          </div>
        </div>
        <PayCurve
          threshold={policy.threshold}
          ceiling={policy.ceiling}
          height={330}
          onThreshold={(threshold) => set({ threshold: String(threshold) })}
          onCeiling={(ceiling) => set({ ceiling: String(ceiling) })}
        />
      </section>

      <section className={s.section} aria-labelledby="pay-title">
        <div className={s.about}>
          <h2 id="pay-title">Pay rules</h2>
          <p>
            An hour of overtime is base pay divided by the normal hours in a month, times the overtime
            rate.
          </p>
        </div>
        <FieldRow>
          <NumberField label="Overtime rate" suffix="times" {...field('overtimeRate')} />
          <NumberField label="Normal hours in a month" suffix="hours" {...field('monthlyHours')} />
          <NumberField
            label="Provident fund"
            suffix="% of base pay"
            hint="Taken off each payslip. Use 0 if you don’t have one."
            {...field('providentFund')}
          />
        </FieldRow>
      </section>

      <section className={s.section} aria-labelledby="company-title">
        <div className={s.about}>
          <h2 id="company-title">Company</h2>
          <p>Shown on every payslip. Changing the currency changes the symbol, not the amounts.</p>
        </div>
        <FieldRow>
          <TextField label="Company name" maxLength={80} {...field('company')} />
          <SelectField label="Currency" {...field('currency')}>
            {Object.entries(CURRENCIES).map(([code, { label }]) => (
              <option key={code} value={code}>
                {label} ({code})
              </option>
            ))}
          </SelectField>
        </FieldRow>
      </section>

      <SaveBar dirty={dirty} data={data} policy={policy} onDiscard={() => set(start)} />
      <LeaveGuard dirty={dirty} />
    </form>
  )
}

/** What the unsaved policy would do to the month being worked on, with the way to keep it. */
function SaveBar({
  dirty,
  data,
  policy,
  onDiscard,
}: {
  dirty: boolean
  data: AppData
  policy: PolicyData
  onDiscard: () => void
}) {
  const month = latestMonth(data)
  const draft = data.months[month].status === 'draft'
  const now = totalsOf(payslipsFor(data, month))
  const then = totalsOf(payslipsFor(data, month, policy))
  const show = (amount: number) => money(amount, data.company.currency)
  return (
    <div className={s.save} data-open={dirty} inert={!dirty}>
      <div>
        <p aria-live="polite">
          {!draft
            ? `This applies from the month after ${monthLabel(month)}, which is approved.`
            : then.allowance === now.allowance && then.over === now.over && then.net === now.net
              ? `Nothing changes for ${monthName(month)}.`
              : `${monthName(month)} would have ${then.over} ${then.over === 1 ? 'person' : 'people'} over the threshold instead of ${now.over}, ${show(then.allowance)} in stress allowance instead of ${show(now.allowance)}, and ${show(then.net)} in net pay instead of ${show(now.net)}.`}
        </p>
        <span>
          <Button kind="outline" onClick={onDiscard}>
            Discard
          </Button>
          <Button kind="primary" type="submit">
            Save policy
          </Button>
        </span>
      </div>
    </div>
  )
}

function LeaveGuard({ dirty }: { dirty: boolean }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  if (blocker.state !== 'blocked') return null
  return (
    <Dialog title="Leave without saving?" onClose={() => blocker.reset()}>
      <p>Your changes to the policy haven’t been saved.</p>
      <DialogActions>
        <Button onClick={() => blocker.proceed()}>Discard changes</Button>
        <Button kind="primary" onClick={() => blocker.reset()}>
          Keep editing
        </Button>
      </DialogActions>
    </Dialog>
  )
}
