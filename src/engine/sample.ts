import { addMonths, daysInMonth, dayIn, dayKey, monthOf, toDate, type DayKey, type MonthKey } from '../lib/months'
import { randomFrom } from '../lib/random'
import { DEFAULT_POLICY, payslipsFor } from './payroll'
import type { AppData, Checkin, Entry, MonthRecord, Person, Relief } from './types'

/** A made-up team with six months of history, so every page has something to show. */

/** Where a signal starts and ends over the six months. */
type Drift = [number, number]

interface Profile {
  name: string
  role: string
  department: string
  salary: number
  taxRate: number
  /** Months before the current one that the person started, and on which day. */
  joined: [number, number]
  /** Months before the current one that the person left, and on which day. */
  left?: [number, number]
  overtime: Drift
  nights: Drift
  workload: Drift
  checkin: Drift
}

const TEAM: Profile[] = [
  { name: 'Ananya Rao', role: 'Platform engineer', department: 'Engineering', salary: 145_000, taxRate: 15, joined: [38, 3], overtime: [9, 38], nights: [0, 5], workload: [106, 146], checkin: [2.1, 4.6] },
  { name: 'Rohan Iyer', role: 'Backend engineer', department: 'Engineering', salary: 120_000, taxRate: 12, joined: [26, 15], overtime: [13, 25], nights: [0, 2], workload: [108, 129], checkin: [2.4, 3.5] },
  { name: 'Sana Qureshi', role: 'Frontend engineer', department: 'Engineering', salary: 110_000, taxRate: 12, joined: [19, 1], overtime: [5, 7], nights: [0, 0], workload: [98, 107], checkin: [1.9, 2.2] },
  { name: 'Vikram Joshi', role: 'QA lead', department: 'Engineering', salary: 98_000, taxRate: 10, joined: [44, 9], overtime: [10, 19], nights: [0, 1], workload: [104, 124], checkin: [2.2, 3.1] },
  { name: 'Meera Nair', role: 'Engineering manager', department: 'Engineering', salary: 195_000, taxRate: 20, joined: [61, 20], overtime: [16, 21], nights: [0, 0], workload: [118, 137], checkin: [2.9, 3.6] },
  { name: 'Kabir Singh', role: 'Support lead', department: 'Support', salary: 72_000, taxRate: 8, joined: [33, 7], overtime: [17, 29], nights: [5, 7], workload: [112, 131], checkin: [3.2, 4.1] },
  { name: "Tara D'Souza", role: 'Support specialist', department: 'Support', salary: 48_000, taxRate: 5, joined: [17, 12], overtime: [31, 8], nights: [7, 2], workload: [136, 106], checkin: [4.4, 2.1] },
  { name: 'Imran Sheikh', role: 'Support specialist', department: 'Support', salary: 46_000, taxRate: 5, joined: [22, 2], overtime: [12, 16], nights: [4, 5], workload: [104, 116], checkin: [2.8, 3.2] },
  { name: 'Leela Thomas', role: 'Support specialist', department: 'Support', salary: 45_000, taxRate: 5, joined: [3, 5], overtime: [4, 9], nights: [1, 3], workload: [90, 108], checkin: [1.8, 2.4] },
  { name: 'Gautam Shetty', role: 'Support specialist', department: 'Support', salary: 47_000, taxRate: 5, joined: [29, 11], left: [2, 14], overtime: [22, 30], nights: [6, 7], workload: [124, 134], checkin: [3.8, 4.2] },
  { name: 'Arjun Patel', role: 'Operations manager', department: 'Operations', salary: 115_000, taxRate: 12, joined: [52, 4], overtime: [12, 17], nights: [1, 2], workload: [110, 122], checkin: [2.5, 2.9] },
  { name: 'Divya Krishnan', role: 'Logistics planner', department: 'Operations', salary: 68_000, taxRate: 7, joined: [15, 18], overtime: [6, 11], nights: [0, 1], workload: [101, 113], checkin: [2.0, 2.4] },
  { name: 'Farah Khan', role: 'Night dispatcher', department: 'Operations', salary: 52_000, taxRate: 5, joined: [30, 6], overtime: [10, 15], nights: [8, 9], workload: [109, 121], checkin: [3.3, 3.7] },
  { name: 'Nikhil Verma', role: 'Warehouse supervisor', department: 'Operations', salary: 58_000, taxRate: 6, joined: [41, 23], overtime: [15, 13], nights: [2, 2], workload: [112, 109], checkin: [2.7, 2.5] },
  { name: 'Priya Menon', role: 'Account manager', department: 'Sales', salary: 88_000, taxRate: 10, joined: [24, 8], overtime: [7, 12], nights: [0, 0], workload: [104, 118], checkin: [2.2, 2.8] },
  { name: 'Dev Malhotra', role: 'Sales executive', department: 'Sales', salary: 62_000, taxRate: 6, joined: [13, 3], overtime: [5, 6], nights: [0, 0], workload: [96, 102], checkin: [1.7, 1.9] },
  { name: 'Zoya Ali', role: 'Sales executive', department: 'Sales', salary: 60_000, taxRate: 6, joined: [0, 9], overtime: [2, 3], nights: [0, 0], workload: [90, 95], checkin: [1.6, 1.8] },
  { name: 'Harish Gupta', role: 'Finance controller', department: 'Finance', salary: 135_000, taxRate: 15, joined: [57, 14], overtime: [14, 22], nights: [0, 0], workload: [109, 126], checkin: [2.4, 3.0] },
  { name: 'Nisha Pillai', role: 'Payroll analyst', department: 'Finance', salary: 64_000, taxRate: 6, joined: [20, 10], overtime: [8, 10], nights: [0, 0], workload: [103, 111], checkin: [2.1, 2.3] },
]

const MONTHS = 6
const NOTES: Record<number, string[]> = {
  1: ['Quiet week.'],
  2: ['Fine overall.', 'Good to have a full weekend.'],
  3: ['Busy, but it was manageable.'],
  4: ['Two late finishes in a row.', 'Covering for someone again.'],
  5: ['Not sleeping well after the night shifts.', 'I need a day off soon.'],
}

/**
 * The month being paid: this one from the 20th, or last month before that,
 * which is when payroll for it is usually still open.
 */
export function payrollMonth(today: Date): MonthKey {
  const month = monthOf(today)
  return today.getDate() >= 20 ? month : addMonths(month, -1)
}

export function sampleData(today: Date): AppData {
  const random = randomFrom(20)
  const near = (value: number, spread: number) => value + (random() * 2 - 1) * spread
  const current = payrollMonth(today)
  const months = Array.from({ length: MONTHS }, (_, i) => addMonths(current, i - MONTHS + 1))
  const now = dayKey(today)

  const people: Person[] = TEAM.map((profile, i) => ({
    id: `person-${i + 1}`,
    name: profile.name,
    role: profile.role,
    department: profile.department,
    salary: profile.salary * 100,
    taxRate: profile.taxRate,
    startDate: dayIn(addMonths(current, -profile.joined[0]), profile.joined[1]),
    endDate: profile.left ? dayIn(addMonths(current, -profile.left[0]), profile.left[1]) : null,
  }))

  const checkins: Checkin[] = []
  const records: Record<MonthKey, MonthRecord> = {}
  const inWork = (person: Person, day: DayKey) =>
    person.startDate <= day && (person.endDate === null || day <= person.endDate)

  months.forEach((month, m) => {
    const along = m / (MONTHS - 1)
    const at = ([from, to]: Drift) => from + (to - from) * along
    const entries: Record<string, Entry> = {}

    people.forEach((person, i) => {
      const profile = TEAM[i]
      const last = dayIn(month, daysInMonth(month))
      if (person.startDate > last || (person.endDate && person.endDate < dayIn(month, 1))) return
      entries[person.id] = {
        overtime: Math.max(0, Math.round(near(at(profile.overtime), 2.4) * 2) / 2),
        nights: Math.max(0, Math.round(near(at(profile.nights), 0.6))),
        workload: Math.max(60, Math.round(near(at(profile.workload), 4))),
      }
      for (const day of fridaysIn(month)) {
        if (day > now || !inWork(person, day) || random() < 0.12) continue
        const value = Math.min(5, Math.max(1, Math.round(near(at(profile.checkin), 0.7))))
        const notes = NOTES[value]
        const note = random() < 0.16 ? notes[Math.floor(random() * notes.length)] : ''
        checkins.push({ id: `checkin-${checkins.length + 1}`, personId: person.id, day, value, note })
      }
    })

    records[month] = { status: 'draft', approvedOn: null, entries, adjustments: {}, payslips: null }
  })

  const idOf = (name: string) => people[TEAM.findIndex((profile) => profile.name === name)].id
  records[months[MONTHS - 2]].adjustments[idOf('Dev Malhotra')] = {
    bonus: 12_000_00,
    deduction: 0,
    note: 'Quarter target met',
  }
  records[current].adjustments[idOf('Nisha Pillai')] = {
    bonus: 5_000_00,
    deduction: 0,
    note: 'Year-end audit cover',
  }

  const reliefs: Relief[] = [
    relief(1, idOf("Tara D'Souza"), 'nights', 'Down to two a month from the next rota.', dayIn(months[2], 6), dayIn(months[3], 2)),
    relief(2, idOf("Tara D'Souza"), 'overtime', 'No more than 10 hours a month.', dayIn(months[2], 6), dayIn(months[4], 1)),
    relief(3, idOf('Kabir Singh'), 'overtime', 'Leela covers two evenings a week.', dayIn(current, 5), null),
    relief(4, idOf('Farah Khan'), 'nights', 'Swap two nights for day shifts.', dayIn(current, 11), null),
  ]

  const data: AppData = {
    version: 1,
    sample: true,
    company: { name: 'Banyan Works', currency: 'INR' },
    policy: DEFAULT_POLICY,
    people,
    months: records,
    checkins,
    reliefs,
  }

  // Every month but the current one has been paid, on its last day.
  for (const month of months.slice(0, -1)) {
    data.months[month] = {
      ...records[month],
      status: 'approved',
      approvedOn: dayIn(month, daysInMonth(month)),
      payslips: payslipsFor(data, month),
    }
  }
  return data
}

function relief(
  n: number,
  personId: string,
  kind: Relief['kind'],
  note: string,
  createdOn: DayKey,
  doneOn: DayKey | null,
): Relief {
  return { id: `relief-${n}`, personId, kind, note, createdOn, doneOn }
}

function fridaysIn(month: MonthKey): DayKey[] {
  const days: DayKey[] = []
  for (let day = 1; day <= daysInMonth(month); day++) {
    const key = dayIn(month, day)
    if (toDate(key).getDay() === 5) days.push(key)
  }
  return days
}

/** A company with nobody in it yet, open for the current month. */
export function emptyData(today: Date): AppData {
  return {
    version: 1,
    sample: false,
    company: { name: 'My company', currency: 'INR' },
    policy: DEFAULT_POLICY,
    people: [],
    months: {
      [monthOf(today)]: { status: 'draft', approvedOn: null, entries: {}, adjustments: {}, payslips: null },
    },
    checkins: [],
    reliefs: [],
  }
}
