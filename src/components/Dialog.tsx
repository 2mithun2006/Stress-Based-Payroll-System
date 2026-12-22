import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Icon } from './Icon'
import s from './Dialog.module.css'

/** A dialog over the page. It is on screen for as long as it is rendered. */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()

  // A layout effect, because closing gives focus back to what opened the dialog
  // and only does so while the dialog is still in the page.
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    element.querySelector<HTMLElement>('input, select, textarea')?.focus()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className={s.dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onPointerDown={(event) => {
        if (event.target === dialog.current) onClose()
      }}
    >
      <div className={s.plate}>
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function DialogActions({ children }: { children: ReactNode }) {
  return <div className={s.actions}>{children}</div>
}
