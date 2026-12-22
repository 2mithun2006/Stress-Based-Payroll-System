import type { ReactNode } from 'react'
import { ButtonLink } from '../components/Button'
import s from './NotFound.module.css'

export function NotFound({
  title = 'There is no page here',
  children,
}: {
  title?: string
  children?: ReactNode
}) {
  return (
    <div className={s.page}>
      <h1>{title}</h1>
      <div>
        {children ?? (
          <>
            <ButtonLink kind="primary" to="/app">
              Open the dashboard
            </ButtonLink>
            <ButtonLink to="/">Go to the front page</ButtonLink>
          </>
        )}
      </div>
    </div>
  )
}
