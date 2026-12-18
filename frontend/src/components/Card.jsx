export function Card({ className = '', children }) {
  return (
    <section className={`rounded-xl border border-line bg-surface shadow-sm ${className}`}>
      {children}
    </section>
  )
}

export function CardHeader({ title, description, actions }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div>
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
