import { useSyncExternalStore } from 'react'
import { sampleData } from '../engine/sample'
import { dataSchema, type AppData } from '../engine/types'

/** The app's data, kept in this browser and shared between its open tabs. */

const KEY = 'stress-payroll/data'
/** Where data goes that this version cannot read, so nothing is thrown away. */
const UNREADABLE_KEY = 'stress-payroll/unreadable'

let current: AppData = load()
let saving = true
const listeners = new Set<() => void>()

function load(): AppData {
  try {
    const text = localStorage.getItem(KEY)
    if (text !== null) {
      const data = parse(text)
      if (data) return data
      localStorage.setItem(UNREADABLE_KEY, text)
    }
  } catch {
    // Storage is switched off. The app still works until the tab is closed.
  }
  return sampleData(new Date())
}

function parse(text: string): AppData | null {
  try {
    const result = dataSchema.safeParse(JSON.parse(text))
    return result.success ? result.data : null
  } catch {
    return null
  }
}

function commit(data: AppData) {
  current = data
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
    saving = true
  } catch {
    saving = false
  }
  for (const listener of listeners) listener()
}

/**
 * Changes the data. Returns a function that puts it back, which does nothing
 * once something else has changed since.
 */
export function change(next: (data: AppData) => AppData): () => void {
  const before = current
  commit(next(before))
  const after = current
  return () => {
    if (current === after) commit(before)
  }
}

export const getData = () => current

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useData(): AppData {
  return useSyncExternalStore(subscribe, getData)
}

/** False when the browser refuses to store data, so changes last only for this visit. */
export function useIsSaving(): boolean {
  return useSyncExternalStore(subscribe, () => saving)
}

/** Reads a backup file. Returns null when it isn't one. */
export const readBackup = parse

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY || event.newValue === null) return
    const data = parse(event.newValue)
    if (!data) return
    current = data
    for (const listener of listeners) listener()
  })
}
