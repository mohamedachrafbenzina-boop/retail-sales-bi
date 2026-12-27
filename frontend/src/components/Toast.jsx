import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'

const ToastContext = createContext(null)

const STYLES = {
  success: { icon: CircleCheck, className: 'text-positive' },
  error: { icon: CircleAlert, className: 'text-negative' },
  info: { icon: Info, className: 'text-ink' },
}

// Short messages after an action ("User created", "Upload failed: ...").
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(1)

  const dismiss = useCallback((id) => setToasts((all) => all.filter((t) => t.id !== id)), [])

  const show = useCallback(
    (type, title, message) => {
      const id = nextId.current++
      setToasts((all) => [...all.slice(-3), { id, type, title, message }])
      setTimeout(() => dismiss(id), type === 'error' ? 8000 : 4500)
    },
    [dismiss],
  )

  const api = useMemo(
    () => ({
      success: (title, message) => show('success', title, message),
      error: (title, message) => show('error', title, message),
      info: (title, message) => show('info', title, message),
    }),
    [show],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col items-end gap-2 sm:left-auto sm:w-96"
        aria-live="polite"
      >
        {toasts.map(({ id, type, title, message }) => {
          const { icon: Icon, className } = STYLES[type]
          return (
            <div
              key={id}
              role={type === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex w-full gap-3 rounded-md border border-control bg-surface p-4"
            >
              <Icon className={`size-5 shrink-0 ${className}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{title}</p>
                {message && <p className="text-sm text-secondary">{message}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(id)}
                className="-m-1 h-fit rounded-sm p-1 text-muted hover:bg-subtle hover:text-ink"
                aria-label="Dismiss notification"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react/only-export-components
export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside <ToastProvider>')
  return context
}
