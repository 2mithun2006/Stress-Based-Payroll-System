import { useEffect } from 'react'
import { clearMessage, useMessage } from '../lib/toast'
import { Icon } from './Icon'
import s from './Toast.module.css'

/** Where `toast` messages appear. */
export function Toaster() {
  const current = useMessage()

  useEffect(() => {
    if (!current) return
    const timer = setTimeout(clearMessage, current.undo ? 9000 : 5000)
    return () => clearTimeout(timer)
  }, [current])

  return (
    <div className={s.toaster} role="status">
      {current && (
        <div className={s.toast} key={current.text}>
          <Icon name="check" />
          <span>{current.text}</span>
          {current.undo && (
            <button
              type="button"
              onClick={() => {
                current.undo?.()
                clearMessage()
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
