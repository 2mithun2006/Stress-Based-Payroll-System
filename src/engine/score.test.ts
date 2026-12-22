import { describe, expect, it } from 'vitest'
import { DEFAULT_POLICY } from './payroll'
import { allowanceRate, bandOf, mainDriver, readingsWithRelief, stressScore } from './score'
import type { Policy, Readings } from './types'

const rest: Readings = { overtime: 0, nights: 0, workload: 100, checkin: 1 }

describe('stressScore', () => {
  it('is 0 when nothing is pressing', () => {
    expect(stressScore(rest, DEFAULT_POLICY).score).toBe(0)
  })

  it('is 100 when every signal is at its limit', () => {
    const full = { overtime: 40, nights: 8, workload: 150, checkin: 5 }
    expect(stressScore(full, DEFAULT_POLICY).score).toBe(100)
  })

  it('stops counting a signal at its limit', () => {
    const at = stressScore({ ...rest, overtime: 40 }, DEFAULT_POLICY).score
    const past = stressScore({ ...rest, overtime: 90 }, DEFAULT_POLICY).score
    expect(at).toBe(35)
    expect(past).toBe(35)
  })

  it('ignores workload at or under capacity', () => {
    expect(stressScore({ ...rest, workload: 60 }, DEFAULT_POLICY).score).toBe(0)
  })

  it('adds each signal by its weight', () => {
    const { score, parts } = stressScore(
      { overtime: 20, nights: 4, workload: 125, checkin: 3 },
      DEFAULT_POLICY,
    )
    expect(score).toBe(50)
    expect(parts.map((part) => part.points).reduce((a, b) => a + b)).toBe(50)
  })

  it('scores on the other three signals when there is no check-in', () => {
    const full: Readings = { overtime: 40, nights: 8, workload: 150, checkin: null }
    const { score, parts } = stressScore(full, DEFAULT_POLICY)
    expect(score).toBe(100)
    expect(parts.find((part) => part.signal === 'checkin')).toMatchObject({ points: 0, most: 0 })
  })

  it('keeps the parts equal to the score for any readings', () => {
    for (let i = 0; i < 400; i++) {
      const readings: Readings = {
        overtime: (i * 7) % 53,
        nights: (i * 3) % 11,
        workload: 80 + ((i * 13) % 90),
        checkin: i % 5 === 0 ? null : 1 + ((i * 17) % 41) / 10,
      }
      const { score, parts } = stressScore(readings, DEFAULT_POLICY)
      expect(parts.reduce((sum, part) => sum + part.points, 0)).toBe(score)
      expect(score).toBeGreaterThanOrEqual(0)
      expect(score).toBeLessThanOrEqual(100)
    }
  })

  it('is 0, not an error, when every weight is 0', () => {
    const none = Object.fromEntries(
      Object.entries(DEFAULT_POLICY.signals).map(([key, value]) => [key, { ...value, weight: 0 }]),
    ) as Policy['signals']
    const { score } = stressScore({ ...rest, overtime: 40 }, { ...DEFAULT_POLICY, signals: none })
    expect(score).toBe(0)
  })
})

describe('allowanceRate', () => {
  const policy = { threshold: 40, ceiling: 20 }

  it('pays nothing up to and at the threshold', () => {
    expect(allowanceRate(0, policy)).toBe(0)
    expect(allowanceRate(40, policy)).toBe(0)
  })

  it('climbs in a straight line to the ceiling', () => {
    expect(allowanceRate(70, policy)).toBe(10)
    expect(allowanceRate(63, policy)).toBe(7.67)
    expect(allowanceRate(100, policy)).toBe(20)
  })
})

describe('bandOf', () => {
  it('splits what is above the threshold into thirds', () => {
    expect([0, 40, 41, 60, 61, 80, 81, 100].map((score) => bandOf(score, 40))).toEqual([
      'steady',
      'steady',
      'loaded',
      'loaded',
      'strained',
      'strained',
      'overloaded',
      'overloaded',
    ])
  })

  it('gives an allowance to everyone who is not steady', () => {
    for (let score = 0; score <= 100; score++) {
      const paid = allowanceRate(score, { threshold: 55, ceiling: 20 }) > 0
      expect(bandOf(score, 55) !== 'steady').toBe(paid)
    }
  })
})

describe('mainDriver', () => {
  it('names the signal with the most points', () => {
    const { parts } = stressScore({ ...rest, overtime: 10, nights: 7 }, DEFAULT_POLICY)
    expect(mainDriver(parts)?.signal).toBe('nights')
  })

  it('names nothing when the score is 0', () => {
    expect(mainDriver(stressScore(rest, DEFAULT_POLICY).parts)).toBeNull()
  })
})

describe('readingsWithRelief', () => {
  const heavy: Readings = { overtime: 30, nights: 5, workload: 140, checkin: 4 }

  it('halves what the plan is about and leaves the rest', () => {
    expect(readingsWithRelief(heavy, 'overtime')).toEqual({ ...heavy, overtime: 15 })
    expect(readingsWithRelief(heavy, 'nights')).toEqual({ ...heavy, nights: 2 })
    expect(readingsWithRelief(heavy, 'tasks')).toEqual({ ...heavy, workload: 120 })
  })

  it('never adds work to someone who is under capacity', () => {
    expect(readingsWithRelief({ ...heavy, workload: 80 }, 'tasks').workload).toBe(80)
  })

  it('leaves the score alone for a day off or a talk', () => {
    expect(readingsWithRelief(heavy, 'recovery')).toEqual(heavy)
    expect(readingsWithRelief(heavy, 'talk')).toEqual(heavy)
  })
})
