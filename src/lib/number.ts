/** Reads a typed number, allowing grouping commas: "1,20,000". Null when it isn't one. */
export function toNumber(text: string): number | null {
  const plain = text.replace(/[,\s]/g, '')
  return /^-?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null
}

/** The number, when it is between the two ends and as whole as asked. */
export function numberIn(text: string, min: number, max: number, whole = false): number | null {
  const value = toNumber(text)
  if (value === null || value < min || value > max) return null
  return whole && !Number.isInteger(value) ? null : value
}
