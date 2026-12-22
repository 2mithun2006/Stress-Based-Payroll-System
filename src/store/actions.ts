import { payslipsFor } from '../engine/payroll'
import type { Adjustment, AppData, Checkin, Entry, MonthRecord, Person, Policy, Relief } from '../engine/types'
import { addMonths, type DayKey, type MonthKey } from '../lib/months'

/**
 * Every change to the data. Each function returns new data and leaves the old
 * untouched, which is what makes undo a matter of putting the old data back.
 */

/** Also works on a plain http address, where crypto.randomUUID is missing. */
export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')

function patchMonth(data: AppData, month: MonthKey, patch: Partial<MonthRecord>): AppData {
  const record = data.months[month]
  if (!record) throw new Error(`${month} has not been started`)
  return { ...data, months: { ...data.months, [month]: { ...record, ...patch } } }
}

function requireDraft(data: AppData, month: MonthKey): MonthRecord {
  const record = data.months[month]
  if (record?.status !== 'draft') throw new Error(`${month} is not open for changes`)
  return record
}

export function savePerson(data: AppData, person: Person): AppData {
  const known = data.people.some((p) => p.id === person.id)
  return {
    ...data,
    people: known
      ? data.people.map((p) => (p.id === person.id ? person : p))
      : [...data.people, person],
  }
}

/** Someone who has been paid stays on record, so their payslips keep a name. */
export function hasBeenPaid(data: AppData, personId: string): boolean {
  return Object.values(data.months).some((record) =>
    record.payslips?.some((payslip) => payslip.personId === personId),
  )
}

export function removePerson(data: AppData, personId: string): AppData {
  if (hasBeenPaid(data, personId)) throw new Error('This person has payslips and cannot be removed')
  const without = <T>(record: Record<string, T>) =>
    Object.fromEntries(Object.entries(record).filter(([id]) => id !== personId))
  return {
    ...data,
    people: data.people.filter((p) => p.id !== personId),
    checkins: data.checkins.filter((c) => c.personId !== personId),
    reliefs: data.reliefs.filter((r) => r.personId !== personId),
    months: Object.fromEntries(
      Object.entries(data.months).map(([month, record]) => [
        month,
        { ...record, entries: without(record.entries), adjustments: without(record.adjustments) },
      ]),
    ),
  }
}

export function setEntries(data: AppData, month: MonthKey, entries: Record<string, Entry>): AppData {
  const record = requireDraft(data, month)
  return patchMonth(data, month, { entries: { ...record.entries, ...entries } })
}

export function setAdjustment(
  data: AppData,
  month: MonthKey,
  personId: string,
  adjustment: Adjustment,
): AppData {
  const record = requireDraft(data, month)
  return patchMonth(data, month, {
    adjustments: { ...record.adjustments, [personId]: adjustment },
  })
}

/** Fixes the payslips as they stand. Later changes to policy or hours don't touch them. */
export function approveMonth(data: AppData, month: MonthKey, today: DayKey): AppData {
  requireDraft(data, month)
  const payslips = payslipsFor(data, month)
  if (payslips.some((payslip) => payslip.net < 0)) throw new Error('A payslip is below zero')
  return patchMonth(data, month, { status: 'approved', approvedOn: today, payslips })
}

export function reopenMonth(data: AppData, month: MonthKey): AppData {
  return patchMonth(data, month, { status: 'draft', approvedOn: null, payslips: null })
}

export const latestMonth = (data: AppData): MonthKey => Object.keys(data.months).sort().at(-1)!

export function startNextMonth(data: AppData): AppData {
  const next = addMonths(latestMonth(data), 1)
  return {
    ...data,
    months: {
      ...data.months,
      [next]: { status: 'draft', approvedOn: null, entries: {}, adjustments: {}, payslips: null },
    },
  }
}

export function addCheckin(data: AppData, checkin: Checkin): AppData {
  return { ...data, checkins: [...data.checkins, checkin] }
}

export function removeCheckin(data: AppData, id: string): AppData {
  return { ...data, checkins: data.checkins.filter((c) => c.id !== id) }
}

export function saveRelief(data: AppData, relief: Relief): AppData {
  const known = data.reliefs.some((r) => r.id === relief.id)
  return {
    ...data,
    reliefs: known
      ? data.reliefs.map((r) => (r.id === relief.id ? relief : r))
      : [...data.reliefs, relief],
  }
}

export function removeRelief(data: AppData, id: string): AppData {
  return { ...data, reliefs: data.reliefs.filter((r) => r.id !== id) }
}

export function savePolicy(data: AppData, policy: Policy): AppData {
  return { ...data, policy }
}

export function saveCompany(data: AppData, company: AppData['company']): AppData {
  return { ...data, company }
}
