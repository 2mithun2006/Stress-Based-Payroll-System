import { useState } from 'react'
import { BandTag } from '../../components/Band'
import { PayCurve } from '../../components/PayCurve'
import { PayslipSheet } from '../../components/PayslipSheet'
import { PressedDisc } from '../../components/PressedDisc'
import { Slider } from '../../components/Slider'
import { calculatePayslip, DEFAULT_POLICY, EMPTY_ADJUSTMENT } from '../../engine/payroll'
import { bandOf, SIGNAL_INFO } from '../../engine/score'
import type { Person, Readings } from '../../engine/types'
import { money } from '../../lib/money'
import { addMonths, dayIn, monthOf } from '../../lib/months'
import s from './Calculator.module.css'

/** A plain full month, so the example never runs into a part-month payslip. */
const month = monthOf(new Date())

const person: Person = {
  id: 'example',
  name: 'Worked example',
  role: 'Full month, no bonus',
  department: '',
  salary: 0,
  taxRate: 8,
  startDate: dayIn(addMonths(month, -12), 1),
  endDate: null,
}

export function Calculator() {
  const [salary, setSalary] = useState(72_000)
  const [readings, setReadings] = useState<Readings & { checkin: number }>({
    overtime: 26,
    nights: 5,
    workload: 124,
    checkin: 4,
  })
  const set = (patch: Partial<typeof readings>) => setReadings({ ...readings, ...patch })
  const payslip = calculatePayslip({
    person: { ...person, salary: salary * 100 },
    month,
    readings,
    adjustment: EMPTY_ADJUSTMENT,
    policy: DEFAULT_POLICY,
  })
  const { threshold, ceiling } = DEFAULT_POLICY

  return (
    <section className={s.section} id="calculator" aria-labelledby="calculator-title">
      <header className={s.intro}>
        <h2 id="calculator-title">Work out one person’s month</h2>
        <p>
          Four things press on a person’s score. Move them and watch what reaches the payslip. This
          is the same calculation the dashboard runs.
        </p>
      </header>

      <div className={s.bench}>
        <div className={s.inputs}>
          <Slider
            label="Overtime"
            value={readings.overtime}
            min={0}
            max={60}
            format={SIGNAL_INFO.overtime.describe}
            onChange={(overtime) => set({ overtime })}
          />
          <Slider
            label="Night shifts"
            value={readings.nights}
            min={0}
            max={12}
            onChange={(nights) => set({ nights })}
          />
          <Slider
            label="Workload"
            value={readings.workload}
            min={60}
            max={180}
            format={SIGNAL_INFO.workload.describe}
            onChange={(workload) => set({ workload })}
          />
          <Slider
            label="Check-in"
            value={readings.checkin}
            min={1}
            max={5}
            format={SIGNAL_INFO.checkin.describe}
            onChange={(checkin) => set({ checkin })}
          />
          <Slider
            label="Base pay"
            value={salary}
            min={20_000}
            max={250_000}
            step={1_000}
            format={(v) => money(v * 100, 'INR')}
            onChange={setSalary}
          />
        </div>

        <div className={s.person}>
          <PressedDisc parts={payslip.parts} />
          <p className={s.score} aria-live="polite">
            <strong>{payslip.score}</strong>
            <span>
              Stress score
              <BandTag band={bandOf(payslip.score, threshold)} />
            </span>
          </p>
        </div>

        <PayslipSheet payslip={payslip} company="" currency="INR" />
      </div>

      <div className={s.rule}>
        <div>
          <h3>Nothing is added below {threshold}</h3>
          <p>
            A score up to {threshold} is ordinary work, already covered by base pay. Past it the
            allowance climbs in a straight line, and it stops at {ceiling}% of base pay however high
            the score goes. You set both ends of the line.
          </p>
        </div>
        <PayCurve threshold={threshold} ceiling={ceiling} score={payslip.score} height={320} />
      </div>
    </section>
  )
}
