export function Card({ className = '', children }) {
  return <section className={`min-w-0 rounded-md border border-line bg-surface ${className}`}>{children}</section>
}

export function CardHeader({ title, description, actions }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {description && <p className="max-w-[70ch] text-sm text-secondary">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
