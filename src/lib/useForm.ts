import { useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'

type Texts = Record<string, string>
type Problems = Partial<Record<string, string>>

/**
 * A form's typed text. Problems show once someone tries to save, and then clear
 * as each field is put right.
 */
export function useForm<T extends Texts>(options: {
  start: T
  /** Says what to fix, by field. Empty when it can be saved. */
  check: (values: T) => Problems
  save: (values: T) => void
}) {
  const [values, setValues] = useState(options.start)
  const [tried, setTried] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const problems = options.check(values)
  const shown = tried ? problems : {}

  const set = (patch: Partial<T>) => setValues((now) => ({ ...now, ...patch }))

  return {
    values,
    set,
    /** Nothing until the first try to save. */
    problems: shown,
    form: {
      ref: form,
      noValidate: true,
      onSubmit(event: FormEvent) {
        event.preventDefault()
        if (Object.keys(problems).length === 0) {
          options.save(values)
          return
        }
        flushSync(() => setTried(true))
        form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus()
      },
    },
    field: (name: keyof T & string) => ({
      name,
      value: values[name],
      error: shown[name],
      onChange: (event: { currentTarget: { value: string } }) =>
        set({ [name]: event.currentTarget.value } as Partial<T>),
    }),
  }
}
