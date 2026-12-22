/**
 * Money is a whole number of the smallest unit (paise, cents), so sums on a
 * payslip always add up exactly.
 */
export type Money = number

/** Currencies with two decimal places, and how each groups its digits. */
export const CURRENCIES = {
  INR: { label: 'Indian rupee', locale: 'en-IN' },
  USD: { label: 'US dollar', locale: 'en-US' },
  EUR: { label: 'Euro', locale: 'en-IE' },
  GBP: { label: 'British pound', locale: 'en-GB' },
  AED: { label: 'UAE dirham', locale: 'en-AE' },
  SGD: { label: 'Singapore dollar', locale: 'en-SG' },
  AUD: { label: 'Australian dollar', locale: 'en-AU' },
  CAD: { label: 'Canadian dollar', locale: 'en-CA' },
} as const

export type Currency = keyof typeof CURRENCIES

const formats = new Map<string, Intl.NumberFormat>()

function format(currency: Currency, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = currency + JSON.stringify(options)
  let found = formats.get(key)
  if (!found) {
    found = new Intl.NumberFormat(CURRENCIES[currency].locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      ...options,
    })
    formats.set(key, found)
  }
  return found
}

/** Whole units, for headlines and tables: ₹84,250 */
export function money(amount: Money, currency: Currency): string {
  return format(currency, { maximumFractionDigits: 0 }).format(amount / 100)
}

/** To the smallest unit, for payslips: ₹84,250.00 */
export function moneyExact(amount: Money, currency: Currency): string {
  return format(currency, { minimumFractionDigits: 2 }).format(amount / 100)
}

/** Short form for chart axes: ₹12L, $1.2M */
export function moneyShort(amount: Money, currency: Currency): string {
  return format(currency, { notation: 'compact', maximumFractionDigits: 1 }).format(amount / 100)
}

/** "₹", for the front of a field. */
export function currencySymbol(currency: Currency): string {
  const parts = format(currency, {}).formatToParts(0)
  return parts.find((part) => part.type === 'currency')!.value
}

export const toMoney = (units: number): Money => Math.round(units * 100)
export const toUnits = (amount: Money): number => amount / 100

/** A percentage of an amount. Percentages are exact to two decimals. */
export function percentOf(amount: Money, percent: number): Money {
  return Math.round((amount * Math.round(percent * 100)) / 10_000)
}
