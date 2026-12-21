import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'

// A modal built on the native <dialog>: focus stays inside, Esc and the X close it.
// Render it only while open: <Dialog open onClose={...}>.
export function Dialog({ open, onClose, title, description, children, className = 'max-w-lg' }) {
  const ref = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (open && dialog && !dialog.open) dialog.showModal()
    if (!open && dialog?.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className={`m-auto w-[calc(100%-2rem)] rounded-xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/40 ${className}`}
    >
      <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-muted hover:bg-sunken hover:text-ink"
          aria-label="Close"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>
      {children}
    </dialog>
  )
}

// Buttons row at the bottom of a dialog form.
export function DialogFooter({ children }) {
  return <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">{children}</footer>
}
