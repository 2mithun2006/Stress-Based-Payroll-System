import type { ReactNode } from 'react'
import s from './PageHeader.module.css'

export function PageHeader({
  title,
  children,
  actions,
}: {
  title: string
  children?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className={s.header}>
      <title>{`${title}, Stress-Based Payroll`}</title>
      <div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {actions && <div className={s.actions}>{actions}</div>}
    </header>
  )
}
