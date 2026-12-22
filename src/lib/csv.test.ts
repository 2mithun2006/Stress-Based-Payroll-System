import { describe, expect, it } from 'vitest'
import { parseCsv, toCsv } from './csv'

describe('parseCsv', () => {
  it('reads quoted cells with commas, quotes and line breaks in them', () => {
    expect(parseCsv('Name,Note\r\n"Rao, Ananya","Said ""busy""\nand left"\r\n')).toEqual([
      ['Name', 'Note'],
      ['Rao, Ananya', 'Said "busy"\nand left'],
    ])
  })

  it('takes semicolons and tabs, a byte order mark and a missing last line break', () => {
    expect(parseCsv('\uFEFFName;Overtime\nAnanya;12,5')).toEqual([
      ['Name', 'Overtime'],
      ['Ananya', '12,5'],
    ])
    expect(parseCsv('Name\tOvertime\nAnanya\t12')).toEqual([
      ['Name', 'Overtime'],
      ['Ananya', '12'],
    ])
  })

  it('skips empty rows', () => {
    expect(parseCsv('Name,Overtime\n\n,\nAnanya,4\n')).toHaveLength(2)
  })
})

describe('toCsv', () => {
  it('stops text from running as a formula, and leaves numbers alone', () => {
    expect(toCsv([['=SUM(A1)', '-2', -2]])).toBe("'=SUM(A1),'-2,-2\r\n")
  })

  it('comes back the same through parseCsv', () => {
    const rows = [
      ['Name', 'Note'],
      ['Rao, Ananya', '=1+1'],
      ['O"Neil', 'two\nlines'],
    ]
    expect(parseCsv(toCsv(rows))).toEqual(rows)
  })
})
