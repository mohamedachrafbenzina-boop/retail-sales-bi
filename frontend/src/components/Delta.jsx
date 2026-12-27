import { formatDecimal, formatPercent } from '../lib/format'

// A change such as 0.12 -> "▲ 12%", or "▲ 1.2 pt" with points. Set lowerIsBetter for the return rate.
export function Delta({ change, points = false, lowerIsBetter = false }) {
  if (change === null || change === undefined) return <span className="num text-muted">n/a</span>
  if (Math.abs(change) < 0.0005) return <span className="num text-muted">0%</span>
  const good = change > 0 !== lowerIsBetter
  return (
    <span className={`num whitespace-nowrap ${good ? 'text-positive' : 'text-negative'}`}>
      <span aria-hidden="true">{change > 0 ? '▲ ' : '▼ '}</span>
      <span className="sr-only">{change > 0 ? 'up ' : 'down '}</span>
      {points ? `${formatDecimal(Math.abs(change) * 100, 1)} pt` : formatPercent(Math.abs(change))}
    </span>
  )
}
