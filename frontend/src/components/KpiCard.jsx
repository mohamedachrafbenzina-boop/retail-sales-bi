import { Skeleton } from './Skeleton'

// One number that matters, with a label and an optional line of context.
export function KpiCard({ label, value, detail, icon: Icon, loading = false }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-muted">{label}</p>
        {Icon && (
          <span className="grid size-8 place-items-center rounded-lg bg-brand-soft text-brand">
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>
      {loading ? (
        <>
          <Skeleton className="mt-3 h-8 w-32" />
          <Skeleton className="mt-2 h-4 w-24" />
        </>
      ) : (
        <>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular-nums">{value}</p>
          {detail && <p className="mt-1 text-sm text-muted">{detail}</p>}
        </>
      )}
    </div>
  )
}

export function KpiGrid({ children }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
}
