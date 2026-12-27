import { Skeleton } from './Skeleton'

// One bar of KPIs with hairline dividers: 2x2 on phones and tablets, one row on desktop.
// The 1px gaps show the line color behind the cells, which draws the dividers.
export function KpiStrip({ label, children }) {
  return (
    <section
      aria-label={label}
      className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line lg:grid-cols-4"
    >
      {children}
    </section>
  )
}

export function Kpi({ label, value, detail, loading = false }) {
  return (
    <div className="min-w-0 bg-surface p-3 sm:p-4">
      <p className="label-micro">{label}</p>
      {loading ? (
        <>
          <Skeleton className="mt-2 h-7 w-3/4 sm:h-8" />
          <Skeleton className="mt-1 h-5 w-1/2" />
        </>
      ) : (
        <>
          <div className="num mt-2 text-lg font-medium tracking-tight text-ink sm:text-xl lg:text-lg xl:text-xl">{value}</div>
          {detail && <div className="mt-1 text-sm text-secondary">{detail}</div>}
        </>
      )}
    </div>
  )
}
