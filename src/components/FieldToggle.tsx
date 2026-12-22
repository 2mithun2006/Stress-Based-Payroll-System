import { toggleField, useField } from '../lib/field'
import s from './FieldToggle.module.css'

/** Switches between the dark and light field, like turning a polarising filter. */
export function FieldToggle() {
  const field = useField()
  return (
    <button
      type="button"
      className={s.toggle}
      onClick={toggleField}
      aria-label={field === 'dark' ? 'Use the light theme' : 'Use the dark theme'}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 3.5a8.5 8.5 0 010 17z" />
      </svg>
    </button>
  )
}
