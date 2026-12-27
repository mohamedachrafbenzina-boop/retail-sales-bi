// What a chart shows on hover: a title, one line per value, and an optional note.
export function ChartTooltip({ title, note, rows }) {
  return (
    <div className="rounded-md border border-control bg-surface px-3 py-2 text-sm">
      <p className="font-semibold text-ink">{title}</p>
      {rows.map(({ label, value, color }) => (
        <p key={label} className="flex items-center justify-between gap-6 text-secondary">
          <span className="flex items-center gap-2">
            {color && <span className="h-0.5 w-3" style={{ background: color }} aria-hidden="true" />}
            {label}
          </span>
          <span className="num text-ink">{value}</span>
        </p>
      ))}
      {note && <p className="mt-1 text-muted">{note}</p>}
    </div>
  )
}
