import type { MonthRecord } from '../engine/types'
import { createAtom } from '../lib/atom'
import type { MonthKey } from '../lib/months'
import { latestMonth } from './actions'
import { useData } from './store'

/** The month the app is looking at. Empty means the latest one. */
const chosen = createAtom<MonthKey | null>(null)

export const chooseMonth = chosen.set

export function useMonth(): { month: MonthKey; record: MonthRecord; months: MonthKey[] } {
  const data = useData()
  const pick = chosen.use()
  const month = pick !== null && data.months[pick] ? pick : latestMonth(data)
  return { month, record: data.months[month], months: Object.keys(data.months).sort() }
}
