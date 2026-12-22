import { flushSync } from 'react-dom'
import { createAtom } from './atom'

/** The dark or light field, kept on the root element where the styles read it. */
export type Field = 'dark' | 'light'

const KEY = 'stress-payroll/field'
const root = document.documentElement
const atom = createAtom<Field>(root.dataset.field === 'light' ? 'light' : 'dark')

export const useField = atom.use
export const getField = atom.get

function show(field: Field) {
  root.dataset.field = field
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', field === 'dark' ? '#000' : '#fff')
  atom.set(field)
}

function setField(field: Field) {
  try {
    localStorage.setItem(KEY, field)
  } catch {
    // The choice then lasts only for this visit.
  }
  show(field)
}

export function toggleField() {
  const next = getField() === 'dark' ? 'light' : 'dark'
  if (!document.startViewTransition) {
    setField(next)
    return
  }
  root.dataset.turning = ''
  const turn = document.startViewTransition(() => flushSync(() => setField(next)))
  turn.finished.finally(() => delete root.dataset.turning)
}

// Paper is white, so pages print from the light field.
let onScreen: Field = getField()
window.addEventListener('beforeprint', () => {
  onScreen = getField()
  flushSync(() => show('light'))
})
window.addEventListener('afterprint', () => show(onScreen))
