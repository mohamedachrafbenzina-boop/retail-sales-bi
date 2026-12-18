import { useId } from 'react'

const controlClass = (hasError) =>
  `block h-10 w-full rounded-lg border bg-surface px-3 text-sm text-ink placeholder:text-subtle transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? 'border-danger focus:border-danger focus:ring-danger/20'
      : 'border-line-strong focus:border-brand focus:ring-brand/20'
  }`

// Label + control + hint or inline error, wired for screen readers.
function FieldShell({ label, hint, error, id, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-message`} className="mt-1.5 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-message`} className="mt-1.5 text-sm text-subtle">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

export function TextField({ label, hint, error, className, ...inputProps }) {
  const id = useId()
  return (
    <FieldShell label={label} hint={hint} error={error} id={id} className={className}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? `${id}-message` : undefined}
        className={controlClass(Boolean(error))}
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
