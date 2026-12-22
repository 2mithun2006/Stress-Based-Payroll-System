/** The four things that press on a person's score. */
export const SIGNALS = ['overtime', 'nights', 'workload', 'checkin'] as const
export type Signal = (typeof SIGNALS)[number]

export const RELIEF_KINDS = {
  overtime: 'Cap overtime',
  nights: 'Fewer night shifts',
  tasks: 'Move work to someone else',
  recovery: 'Give a recovery day',
  talk: 'Talk it through',
} as const
export type ReliefKind = keyof typeof RELIEF_KINDS
