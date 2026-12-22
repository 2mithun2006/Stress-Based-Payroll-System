import type { Policy, Readings, ScorePart, Signal } from './types'
import { SIGNALS } from './types'

interface SignalInfo {
  label: string
  /** The value at which the signal starts to count. */
  from: number
  unit: string
  describe: (value: number) => string
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export const SIGNAL_INFO: Record<Signal, SignalInfo> = {
  overtime: {
    label: 'Overtime',
    from: 0,
    unit: 'hours',
    describe: (value) => plural(value, 'hour', 'hours'),
  },
  nights: {
    label: 'Night shifts',
    from: 0,
    unit: 'shifts',
    describe: (value) => plural(value, 'shift', 'shifts'),
  },
  workload: {
    label: 'Workload',
    from: 100,
    unit: '% of capacity',
    describe: (value) => `${value}% of capacity`,
  },
  checkin: {
    label: 'Check-ins',
    from: 1,
    unit: 'out of 5',
    describe: (value) => `${Math.round(value * 10) / 10} out of 5`,
  },
}

export interface Score {
  score: number
  parts: ScorePart[]
}

/**
 * The stress score, from 0 to 100. Each signal is measured against its limit in
 * the policy and counts by its weight. Someone who didn't check in is scored on
 * the other three signals, so staying quiet never moves the score.
 */
export function stressScore(readings: Readings, policy: Policy): Score {
  const used = SIGNALS.filter((signal) => readings[signal] !== null)
  const totalWeight = used.reduce((sum, signal) => sum + policy.signals[signal].weight, 0)

  const exact = SIGNALS.map((signal) => {
    const value = readings[signal]
    const { weight, limit } = policy.signals[signal]
    const { from } = SIGNAL_INFO[signal]
    const share =
      value === null || limit <= from ? 0 : Math.min(1, Math.max(0, (value - from) / (limit - from)))
    const most = value === null || totalWeight === 0 ? 0 : (100 * weight) / totalWeight
    return { signal, share, most, points: share * most }
  })

  const score = Math.round(exact.reduce((sum, part) => sum + part.points, 0) + 1e-9)
  const whole = shareOut(
    exact.map((part) => part.points),
    score,
  )
  return { score, parts: exact.map((part, i) => ({ ...part, points: whole[i] })) }
}

/** Rounds each part so the parts still add up to the total. */
function shareOut(parts: number[], total: number): number[] {
  const floors = parts.map((part) => Math.floor(part + 1e-9))
  let left = total - floors.reduce((sum, part) => sum + part, 0)
  const order = parts
    .map((part, i) => ({ i, rest: part - floors[i] }))
    .sort((a, b) => b.rest - a.rest)
  for (const { i } of order) {
    if (left <= 0) break
    floors[i]++
    left--
  }
  return floors
}

/**
 * Stress allowance as a percentage of base pay: nothing up to the threshold,
 * then a straight line to the ceiling at a score of 100.
 */
export function allowanceRate(score: number, policy: Pick<Policy, 'threshold' | 'ceiling'>): number {
  if (score <= policy.threshold) return 0
  const climb = (score - policy.threshold) / (100 - policy.threshold)
  return Math.round(Math.min(1, climb) * policy.ceiling * 100) / 100
}

export const BANDS = ['steady', 'loaded', 'strained', 'overloaded'] as const
export type Band = (typeof BANDS)[number]

export const BAND_LABEL: Record<Band, string> = {
  steady: 'Steady',
  loaded: 'Loaded',
  strained: 'Strained',
  overloaded: 'Overloaded',
}

/** The lowest score in each band. Above the threshold the bands are equal thirds. */
export function bandStarts(threshold: number): Record<Band, number> {
  const step = (100 - threshold) / 3
  return {
    steady: 0,
    loaded: threshold,
    strained: threshold + step,
    overloaded: threshold + 2 * step,
  }
}

export function bandOf(score: number, threshold: number): Band {
  const starts = bandStarts(threshold)
  if (score <= starts.loaded) return 'steady'
  if (score <= starts.strained) return 'loaded'
  if (score <= starts.overloaded) return 'strained'
  return 'overloaded'
}

/** The signal that adds the most points, or null when nothing does. */
export function mainDriver(parts: ScorePart[]): ScorePart | null {
  const top = parts.reduce((a, b) => (b.points > a.points ? b : a), parts[0])
  return top && top.points > 0 ? top : null
}
