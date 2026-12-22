import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router'
import { FieldToggle } from '../../components/FieldToggle'
import { Icon, type IconName } from '../../components/Icon'
import { Toaster } from '../../components/Toast'
import { Wordmark } from '../../components/Wordmark'
import { useIsSaving } from '../../store/store'
import s from './Shell.module.css'

const PAGES: { to: string; label: string; icon: IconName }[] = [
  { to: '/app', label: 'Overview', icon: 'overview' },
  { to: '/app/people', label: 'People', icon: 'people' },
  { to: '/app/timesheet', label: 'Timesheet', icon: 'timesheet' },
  { to: '/app/payroll', label: 'Payroll', icon: 'payroll' },
  { to: '/app/check-in', label: 'Check-in', icon: 'checkin' },
  { to: '/app/policy', label: 'Policy', icon: 'policy' },
]

export function Shell() {
  const saving = useIsSaving()
  const { pathname } = useLocation()
  const arrivedBy = useNavigationType()
  const main = useRef<HTMLElement>(null)

  // After following a link that is not on the new page, start from the content.
  useEffect(() => {
    if (arrivedBy === 'POP' || document.activeElement !== document.body) return
    main.current!.focus({ preventScroll: true })
  }, [pathname, arrivedBy])

  return (
    <div className={s.shell}>
      <button type="button" className={s.skip} onClick={() => main.current!.focus()}>
        Skip to content
      </button>
      <header className={s.header}>
        <Wordmark />
        <nav aria-label="Main" className={s.nav}>
          {PAGES.map(({ to, label, icon }) => (
            <NavLink key={to} to={to} end={to === '/app'}>
              <Icon name={icon} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <FieldToggle />
      </header>
      {!saving && (
        <p className={s.notice} role="alert">
          This browser is not letting the site store data. You can carry on, but changes will be lost
          when you close the tab. Download a backup from Policy to keep them.
        </p>
      )}
      <main className={s.main} ref={main} tabIndex={-1}>
        <Outlet />
      </main>
      <Toaster />
    </div>
  )
}
