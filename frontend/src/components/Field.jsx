import { useId } from 'react'

const controlClass = (hasError) =>
  `block h-10 w-full rounded-md border bg-surface px-3 text-base text-ink placeholder:text-muted focus:outline-none focus:ring-1 disabled:opacity-50 sm:text-sm ${
    hasError
      ? 'border-negative focus:ring-negative'
      : 'border-control focus:border-ink focus:ring-ink'
  }`

// Label + control + hint or inline error, wired for screen readers.
function FieldShell({ label, hint, error, id, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-secondary">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-message`} className="mt-1 text-sm text-negative" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-message`} className="mt-1 text-sm text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

export function TextField({ label, hint, error, className, mono = false, ...inputProps }) {
  const id = useId()
  return (
    <FieldShell label={label} hint={hint} error={error} id={id} className={className}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? `${id}-message` : undefined}
        className={`${controlClass(Boolean(error))} ${mono || inputProps.type === 'date' ? 'num' : ''}`}
        {...inputProps}
      />
    </FieldShell>
  )
}

export function SelectField({ label, hint, error, className, children, ...selectProps }) {
  const id = useId()
  return (
    <FieldShell label={label} hint={hint} error={error} id={id} className={className}>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? `${id}-message` : undefined}
        className={controlClass(Boolean(error))}
        {...selectProps}
      >
        {children}
      </select>
    </FieldShell>
  )
}
