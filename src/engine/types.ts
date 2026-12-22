import { z } from 'zod'
import { CURRENCIES, type Currency } from '../lib/money'
import { isDayKey } from '../lib/months'

/**
 * Everything the app saves. The schemas guard the two ways data comes in from
 * outside: what the browser stored, and a backup file someone restores.
 */

export const SIGNALS = ['overtime', 'nights', 'workload', 'checkin'] as const
export type Signal = (typeof SIGNALS)[number]

const day = z.string().refine(isDayKey, 'Not a date')
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)
const amount = z.number().int().min(0).max(1e12)
const percent = z.number().min(0).max(100)

const signalPolicy = z.object({ weight: percent, limit: z.number().positive().max(1000) })

export const policySchema = z.object({
  /** How much each signal counts, and the value at which it counts in full. */
  signals: z.object({
    overtime: signalPolicy,
    nights: signalPolicy,
    workload: signalPolicy,
    checkin: signalPolicy,
  }),
  /** The score at which the allowance starts. */
  threshold: z.number().int().min(0).max(95),
  /** The allowance at a score of 100, as a percentage of base pay. */
  ceiling: percent,
  /** Pay for one overtime hour, as a multiple of the normal hourly rate. */
  overtimeRate: z.number().min(1).max(5),
  /** Normal working hours in a month, used to find the hourly rate. */
  monthlyHours: z.number().min(1).max(744),
  /** Taken from base pay, as a percentage. */
  providentFund: percent,
})
export type Policy = z.infer<typeof policySchema>

export const personSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  role: z.string().trim().max(80),
  department: z.string().trim().min(1).max(60),
  /** Monthly base pay. */
  salary: amount,
  taxRate: percent,
  startDate: day,
  endDate: day.nullable(),
})
export type Person = z.infer<typeof personSchema>

export const entrySchema = z.object({
  overtime: z.number().min(0).max(300),
  nights: z.number().int().min(0).max(31),
  workload: z.number().min(0).max(400),
})
export type Entry = z.infer<typeof entrySchema>

export const adjustmentSchema = z.object({
  bonus: amount,
  deduction: amount,
  note: z.string().max(200),
})
export type Adjustment = z.infer<typeof adjustmentSchema>

const readingsSchema = entrySchema.extend({ checkin: z.number().min(1).max(5).nullable() })
/** One person's month as the score sees it. No check-ins leaves that one empty. */
export type Readings = z.infer<typeof readingsSchema>

const partSchema = z.object({
  signal: z.enum(SIGNALS),
  /** How far the signal is towards its limit, from 0 to 1. */
  share: z.number(),
  /** Points out of the score that come from this signal. */
  points: z.number(),
  /** The most points this signal could add. */
  most: z.number(),
})
export type ScorePart = z.infer<typeof partSchema>

export const payslipSchema = z.object({
  personId: z.string(),
  month,
  name: z.string(),
  role: z.string(),
  department: z.string(),
  daysPaid: z.number().int(),
  daysInMonth: z.number().int(),
  readings: readingsSchema,
  score: z.number().int().min(0).max(100),
  parts: z.array(partSchema),
  threshold: z.number(),
  ceiling: z.number(),
  /** Stress allowance as a percentage of base pay. */
  allowanceRate: z.number(),
  base: amount,
  overtime: amount,
  allowance: amount,
  bonus: amount,
  gross: amount,
  providentFund: amount,
  tax: amount,
  deduction: amount,
  net: z.number().int(),
  note: z.string(),
})
export type Payslip = z.infer<typeof payslipSchema>

export const monthSchema = z.object({
  status: z.enum(['draft', 'approved']),
  approvedOn: day.nullable(),
  entries: z.record(z.string(), entrySchema),
  adjustments: z.record(z.string(), adjustmentSchema),
  /** Fixed when the month is approved, so later changes never alter them. */
  payslips: z.array(payslipSchema).nullable(),
})
export type MonthRecord = z.infer<typeof monthSchema>

export const checkinSchema = z.object({
  id: z.string(),
  personId: z.string(),
  day,
  value: z.number().int().min(1).max(5),
  note: z.string().max(280),
})
export type Checkin = z.infer<typeof checkinSchema>

export const RELIEF_KINDS = {
  overtime: 'Cap overtime',
  nights: 'Fewer night shifts',
  tasks: 'Move work to someone else',
  recovery: 'Give a recovery day',
  talk: 'Talk it through',
} as const
export type ReliefKind = keyof typeof RELIEF_KINDS

export const reliefSchema = z.object({
  id: z.string(),
  personId: z.string(),
  kind: z.enum(Object.keys(RELIEF_KINDS) as [ReliefKind, ...ReliefKind[]]),
  note: z.string().max(200),
  createdOn: day,
  doneOn: day.nullable(),
})
export type Relief = z.infer<typeof reliefSchema>

export const dataSchema = z.object({
  version: z.literal(1),
  /** True while the made-up team is loaded. */
  sample: z.boolean(),
  company: z.object({
    name: z.string().trim().min(1).max(80),
    currency: z.enum(Object.keys(CURRENCIES) as [Currency, ...Currency[]]),
  }),
  policy: policySchema,
  people: z.array(personSchema),
  months: z.record(month, monthSchema),
  checkins: z.array(checkinSchema),
  reliefs: z.array(reliefSchema),
})
export type AppData = z.infer<typeof dataSchema>
