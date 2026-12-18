import { CircleAlert } from 'lucide-react'
import { Button } from './Button'

// Shown inside a card when its data failed to load.
export function ErrorNotice({ error, onRetry }) {
  return (
    <div className="flex flex-wrap items-center gap-3 px-5 py-6" role="alert">
      <CircleAlert className="size-5 shrink-0 text-danger" aria-hidden="true" />
      <p className="flex-1 text-sm text-ink">{error.message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}
