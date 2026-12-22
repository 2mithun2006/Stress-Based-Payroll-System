import { useId, type ComponentProps, type ReactNode } from 'react'
import s from './Fields.module.css'

interface Frame {
  label: string
  hint?: ReactNode
  error?: string
  /** Shown inside the box, after what is typed. */
  suffix?: string
  /** Shown inside the box, before what is typed. */
  prefix?: string
}

function useFrame({ label, hint, error, prefix, suffix }: Frame) {
  const id = useId()
  const note = error ?? hint
  const props = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': note ? `${id}-note` : undefined,
  }
  const wrap = (control: ReactNode) => (
    <div className={s.field}>
      <label htmlFor={id}>{label}</label>
      <div className={s.box} data-invalid={error ? true : undefined}>
        {prefix && <span>{prefix}</span>}
        {control}
        {suffix && <span>{suffix}</span>}
      </div>
      {note && (
        <p id={`${id}-note`} data-error={error ? true : undefined}>
          {note}
        </p>
      )}
    </div>
  )
  return { props, wrap }
}

export function TextField(all: Frame & Omit<ComponentProps<'input'>, 'prefix'>) {
  const { label, hint, error, prefix, suffix, ...rest } = all
  const { props, wrap } = useFrame({ label, hint, error, prefix, suffix })
  return wrap(<input type="text" autoComplete="off" {...rest} {...props} />)
}

export function TextAreaField(all: Frame & Omit<ComponentProps<'textarea'>, 'prefix'>) {
  const { label, hint, error, prefix, suffix, ...rest } = all
  const { props, wrap } = useFrame({ label, hint, error, prefix, suffix })
  return wrap(<textarea rows={3} {...rest} {...props} />)
}

/** Plain text with a number keypad, so "1,20,000" and half-typed numbers are left alone. */
export function NumberField(all: Frame & Omit<ComponentProps<'input'>, 'prefix' | 'type'>) {
  return <TextField inputMode="decimal" {...all} />
}

export function SelectField(all: Frame & Omit<ComponentProps<'select'>, 'prefix'>) {
  const { label, hint, error, prefix, suffix, ...rest } = all
  const { props, wrap } = useFrame({ label, hint, error, prefix, suffix })
  return wrap(<select {...rest} {...props} />)
}

/** Fields side by side, dropping to one column where they don't fit. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <div className={s.row}>{children}</div>
}

export function FieldStack({ children }: { children: ReactNode }) {
  return <div className={s.stack}>{children}</div>
}
