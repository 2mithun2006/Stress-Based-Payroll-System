import { StrictMode, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import '@fontsource-variable/archivo/wdth.css'
import './styles/tokens.css'
import './styles/base.css'
import type * as AppPages from './pages/app'
import { Broken } from './pages/Broken'
import { Home } from './pages/home/Home'
import { NotFound } from './pages/NotFound'
import { Root } from './pages/Root'

const page = (name: keyof typeof AppPages) => async (): Promise<{ Component: ComponentType }> => {
  const pages = await import('./pages/app')
  return { Component: pages[name] }
}

// Addresses after a # work on any static host, with no server rules to set up.
const router = createHashRouter([
  {
    Component: Root,
    ErrorBoundary: Broken,
    HydrateFallback: () => null,
    children: [
      { index: true, Component: Home },
      {
        path: 'app',
        lazy: page('Shell'),
        children: [
          { index: true, lazy: page('Overview') },
          { path: 'people', lazy: page('People') },
          { path: 'people/:id', lazy: page('Person') },
          { path: 'timesheet', lazy: page('Timesheet') },
          { path: 'payroll', lazy: page('Payroll') },
          { path: 'payroll/:month', lazy: page('Payslips') },
          { path: 'payroll/:month/:personId', lazy: page('Payslip') },
          { path: 'check-in', lazy: page('CheckIn') },
          { path: 'policy', lazy: page('Policy') },
          { path: '*', Component: NotFound },
        ],
      },
      { path: '*', Component: NotFound },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
