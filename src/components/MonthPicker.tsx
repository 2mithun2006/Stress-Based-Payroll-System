import { monthLabel } from '../lib/months'
import { chooseMonth, useMonth } from '../store/month'
import { useData } from '../store/store'
import { Icon } from './Icon'
import s from './MonthPicker.module.css'

/** Steps through the months, or jumps to one from the list. */
export function MonthPicker() {
  const data = useData()
  const { month, months } = useMonth()
  const at = months.indexOf(month)
  return (
    <div className={s.picker}>
      <button
        type="button"
        aria-label="Previous month"
        disabled={at === 0}
        onClick={() => chooseMonth(months[at - 1])}
      >
        <Icon name="left" />
      </button>
      <select
        aria-label="Month"
        value={month}
        onChange={(event) => chooseMonth(event.currentTarget.value)}
      >
        {months.toReversed().map((key) => (
          <option key={key} value={key}>
            {monthLabel(key)}
            {data.months[key].status === 'draft' ? ', draft' : ''}
          </option>
        ))}
      </select>
      <button
        type="button"
        aria-label="Next month"
        disabled={at === months.length - 1}
        onClick={() => chooseMonth(months[at + 1])}
      >
        <Icon name="right" />
      </button>
    </div>
  )
}
