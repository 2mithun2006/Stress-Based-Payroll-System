import type { ReliefKind, Signal } from './signals'
import type { Policy, Readings, ScorePart } from './types'
import { SIGNALS } from './signals'

interface SignalInfo {
  label: string
  /** The value at which the signal starts to count. */
  from: number
  unit: string
  describe: (value: number) => string
  /** Fits after "Mostly from". */
  source: (value: number) => string
}

const tenths = (value: number) => Math.round(value * 10) / 10
const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString('en')} ${n === 1 ? one : many}`

export const SIGNAL_INFO: Record<Signal, SignalInfo> = {
  overtime: {
    label: 'Overtime',
    from: 0,
    unit: 'hours',
    describe: (value) => plural(value, 'hour', 'hours'),
    source: (value) => `${plural(value, 'hour', 'hours')} of overtime`,
  },
  nights: {
    label: 'Night shifts',
    from: 0,
    unit: 'shifts',
    describe: (value) => plural(value, 'shift', 'shifts'),
    source: (value) => plural(value, 'night shift', 'night shifts'),
  },
  workload: {
    label: 'Workload',
    from: 100,
    unit: '% of capacity',
    describe: (value) => `${value}% of capacity`,
    source: (value) => `a workload of ${value}%`,
  },
  checkin: {
    label: 'Check-ins',
    from: 1,
    unit: 'out of 5',
    describe: (value) => `${tenths(value)} out of 5`,
    source: (value) => `check-ins of ${tenths(value)} out of 5`,
  },
}

/** What each check-in value means, from 1 to 5. */
export const CHECKIN_LABEL: Record<number, string> = {
  1: 'Easy',
  2: 'Fine',
  3: 'Busy',
  4: 'Heavy',
  5: 'Too much',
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
    return { signal, share, most, limit, points: share * most }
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

/** What a relief plan aims for: half the overtime, half the nights, or half the extra work. */
export function readingsWithRelief(readings: Readings, kind: ReliefKind): Readings {
  switch (kind) {
    case 'overtime':
      return { ...readings, overtime: readings.overtime / 2 }
    case 'nights':
      return { ...readings, nights: Math.floor(readings.nights / 2) }
    case 'tasks':
      return { ...readings, workload: Math.min(readings.workload, (readings.workload + 100) / 2) }
    case 'recovery':
    case 'talk':
      return readings
  }
}

/** The signal that adds the most points, or null when nothing does. */
export function mainDriver(parts: ScorePart[]): ScorePart | null {
  const top = parts.reduce((a, b) => (b.points > a.points ? b : a), parts[0])
  return top && top.points > 0 ? top : null
}
