import type { ComponentProps } from 'react'
import { Link } from 'react-router'
import s from './Button.module.css'

interface Look {
  kind?: 'primary' | 'outline' | 'quiet'
  small?: boolean
}

const look = ({ kind = 'outline', small }: Look, extra?: string) =>
  [s.button, s[kind], small && s.small, extra].filter(Boolean).join(' ')

export function Button({ kind, small, className, ...rest }: Look & ComponentProps<'button'>) {
  return <button type="button" className={look({ kind, small }, className)} {...rest} />
}

export function ButtonLink({ kind, small, className, ...rest }: Look & ComponentProps<typeof Link>) {
  return <Link className={look({ kind, small }, className)} {...rest} />
}
