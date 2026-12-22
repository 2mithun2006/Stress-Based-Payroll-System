import { useRouteError } from 'react-router'
import { Button } from '../components/Button'
import { NotFound } from './NotFound'

/** Shown when a page fails to load or to draw. */
export function Broken() {
  const error = useRouteError()
  console.error(error)
  return (
    <NotFound title="This page stopped working">
      <p>
        Your data is still stored in this browser. Reload to carry on. If you were offline, connect
        first.
      </p>
      <Button kind="primary" onClick={() => location.reload()}>
        Reload
      </Button>
    </NotFound>
  )
}
