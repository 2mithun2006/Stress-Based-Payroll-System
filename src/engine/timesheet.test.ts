import { describe, expect, it } from 'vitest'
import { readTimesheet, writeTimesheet } from './timesheet'
import type { Person } from './types'

const person = (id: string, name: string): Person => ({
  id,
  name,
  role: '',
  department: 'Support',
  salary: 50_000_00,
  taxRate: 10,
  startDate: '2026-01-01',
  endDate: null,
})
const people = [person('a', 'Ananya Rao'), person('b', 'Kabir Singh')]

describe('timesheet files', () => {
  it('come back the same', () => {
    const entries = {
      a: { overtime: 12.5, nights: 3, workload: 120 },
      b: { overtime: 0, nights: 0, workload: 95 },
    }
    expect(readTimesheet(writeTimesheet(people, entries), people, {})).toEqual({ entries, problems: [] })
  })

  it('match names in any case and keep numbers that are left out', () => {
    const file = 'name;Workload\nANANYA RAO;130%'
    const current = { a: { overtime: 8, nights: 2, workload: 100 } }
    expect(readTimesheet(file, people, current).entries).toEqual({
      a: { overtime: 8, nights: 2, workload: 130 },
    })
  })

  it('say which rows could not be read, and still take the rest', () => {
    const file = 'Name,Overtime,Night shifts\nSomeone Else,4,0\nAnanya Rao,lots,1\nKabir Singh,6,2.5\nKabir Singh,6,2'
    const { entries, problems } = readTimesheet(file, people, {})
    expect(entries).toEqual({ b: { overtime: 6, nights: 2, workload: 100 } })
    expect(problems).toHaveLength(3)
    expect(problems[0]).toContain('Row 2: nobody on the team is called Someone Else')
    expect(problems[2]).toContain('a whole number from 0 to 31')
  })

  it('refuse to guess between two people with one name', () => {
    const twins = [...people, person('c', 'Kabir Singh')]
    const { entries, problems } = readTimesheet('Name,Overtime\nKabir Singh,6', twins, {})
    expect(entries).toEqual({})
    expect(problems[0]).toContain('2 people are called Kabir Singh')
  })

  it('explain the headings when they are missing', () => {
    expect(readTimesheet('Ananya Rao,6', people, {}).problems[0]).toContain('first row needs')
  })
})
