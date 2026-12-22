import { Link } from 'react-router'
import { LoadDisc } from './LoadDisc'
import s from './Wordmark.module.css'

const MARK = [
  { signal: 'overtime', points: 34 },
  { signal: 'checkin', points: 30 },
] as const

export function Wordmark({ to = '/' }: { to?: string }) {
  return (
    <Link className={s.wordmark} to={to}>
      <LoadDisc parts={[...MARK]} size={26} />
      <span>Stress-Based Payroll</span>
    </Link>
  )
}
