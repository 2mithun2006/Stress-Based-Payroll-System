import { Outlet, ScrollRestoration } from 'react-router'

/** Around every page. Going back returns to where the page was scrolled. */
export function Root() {
  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  )
}
