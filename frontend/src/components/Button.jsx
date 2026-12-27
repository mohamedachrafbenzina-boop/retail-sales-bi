import { LoaderCircle } from 'lucide-react'

const VARIANTS = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-50',
  secondary: 'border border-control bg-surface text-ink hover:bg-subtle disabled:opacity-50',
  danger: 'border border-control bg-surface text-negative hover:bg-subtle disabled:opacity-50',
  ghost: 'text-secondary hover:bg-subtle hover:text-ink disabled:opacity-50',
}

const SIZES = {
  sm: 'h-8 gap-2 px-3 text-sm',
  md: 'h-10 gap-2 px-4 text-sm',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  className = '',
  children,
  disabled,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center rounded-md font-sans font-medium whitespace-nowrap disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        Icon && <Icon className="size-4" aria-hidden="true" />
      )}
      {children}
    </button>
  )
}
