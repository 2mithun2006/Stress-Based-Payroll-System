import { toNumber } from '../lib/number'
import { parseCsv, toCsv } from '../lib/csv'
import { EMPTY_ENTRY } from './payroll'
import { entrySchema, type Entry, type Person } from './types'

/** The columns of a timesheet file. Reading looks only at how a heading starts. */
const COLUMNS = [
  { key: 'overtime', heading: 'Overtime (hours)', starts: 'overtime' },
  { key: 'nights', heading: 'Night shifts', starts: 'night' },
  { key: 'workload', heading: 'Workload (% of capacity)', starts: 'workload' },
] as const

export type EntryKey = (typeof COLUMNS)[number]['key']

/** What each number may be, and how to say so. */
export const ENTRY_LIMITS: Record<EntryKey, { max: number; whole: boolean; say: string }> = {
  overtime: { max: 300, whole: false, say: 'a number from 0 to 300' },
  nights: { max: 31, whole: true, say: 'a whole number from 0 to 31' },
  workload: { max: 400, whole: false, say: 'a number from 0 to 400' },
}

export function writeTimesheet(people: Person[], entries: Record<string, Entry>): string {
  return toCsv([
    ['Name', ...COLUMNS.map((column) => column.heading)],
    ...people.map((person) => {
      const entry = entries[person.id] ?? EMPTY_ENTRY
      return [person.name, ...COLUMNS.map((column) => entry[column.key])]
    }),
  ])
}

export interface TimesheetFile {
  /** New entries by person, for the rows that could be read. */
  entries: Record<string, Entry>
  /** What was wrong with the other rows. */
  problems: string[]
}

/**
 * Reads a timesheet file against the people it can apply to. An empty cell or
 * a missing column leaves that number as it was.
 */
export function readTimesheet(
  text: string,
  people: Person[],
  current: Record<string, Entry>,
): TimesheetFile {
  const [headings = [], ...rows] = parseCsv(text)
  const find = (start: string) => headings.findIndex((h) => h.toLowerCase().startsWith(start))
  const nameAt = find('name')
  const columns = COLUMNS.map((column) => ({ ...column, at: find(column.starts) })).filter(
    (column) => column.at >= 0,
  )
  if (nameAt < 0 || columns.length === 0) {
    return {
      entries: {},
      problems: [
        'The first row needs a “Name” heading and at least one of “Overtime”, “Night shifts” or “Workload”. Download the timesheet to get a file with the right headings.',
      ],
    }
  }

  const entries: Record<string, Entry> = {}
  const problems: string[] = []
  rows.forEach((row, i) => {
    const line = `Row ${i + 2}`
    const name = row[nameAt] ?? ''
    const matches = people.filter((p) => p.name.toLowerCase() === name.toLowerCase())
    if (matches.length === 0) {
      problems.push(name ? `${line}: nobody on the team is called ${name}.` : `${line} has no name.`)
      return
    }
    if (matches.length > 1) {
      problems.push(`${line}: ${matches.length} people are called ${name}, so enter theirs by hand.`)
      return
    }
    const [{ id }] = matches
    const entry = { ...(entries[id] ?? current[id] ?? EMPTY_ENTRY) }
    for (const { key, heading, at } of columns) {
      const cell = (row[at] ?? '').replace(/%$/, '')
      if (cell === '') continue
      const value = toNumber(cell)
      if (value === null || !entrySchema.shape[key].safeParse(value).success) {
        problems.push(`${line}: ${heading} for ${name} should be ${ENTRY_LIMITS[key].say}, not “${cell}”.`)
        return
      }
      entry[key] = value
    }
    entries[id] = entry
  })
  return { entries, problems }
}
