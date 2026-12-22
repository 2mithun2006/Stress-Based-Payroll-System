import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

/** The dark or light field, kept on the root element where the styles read it. */
export type Field = 'dark' | 'light'

const KEY = 'stress-payroll/field'
const listeners = new Set<() => void>()

const getField = (): Field =>
  document.documentElement.dataset.field === 'light' ? 'light' : 'dark'

function setField(field: Field) {
  document.documentElement.dataset.field = field
  try {
    localStorage.setItem(KEY, field)
  } catch {
    // The choice then lasts only for this visit.
  }
  for (const listener of listeners) listener()
}

export function toggleField() {
  const next = getField() === 'dark' ? 'light' : 'dark'
  if (!document.startViewTransition) {
    setField(next)
    return
  }
  document.startViewTransition(() => flushSync(() => setField(next)))
}

export function useField(): Field {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, getField)
}
