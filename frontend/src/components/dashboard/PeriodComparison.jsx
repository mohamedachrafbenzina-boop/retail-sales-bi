import { CalendarRange } from 'lucide-react'
import { formatAmount, formatDate, formatDecimal, formatInteger, formatPercent } from '../../lib/format'
import { Card, CardHeader } from '../Card'
import { DataTable } from '../DataTable'
import { Delta } from '../Delta'
import { EmptyState } from '../EmptyState'
import { ErrorNotice } from '../ErrorNotice'
import { Segmented } from '../Segmented'

const VERSUS = [
  { value: 'previous', label: 'Previous period' },
  { value: 'year', label: 'Last year' },
]

const ROWS = [
  { key: 'revenue', label: 'Revenue', format: formatAmount },
  { key: 'gross_margin', label: 'Gross margin', format: formatAmount },
  { key: 'margin_pct', label: 'Margin %', format: formatPercent, points: true },
  { key: 'transactions', label: 'Transactions', format: formatInteger },
  { key: 'average_basket', label: 'Average basket', format: formatAmount },
  { key: 'units_per_transaction', label: 'Units per basket', format: (v) => formatDecimal(v, 2) },
  { key: 'return_rate', label: 'Return rate', format: formatPercent, points: true, lowerIsBetter: true },
]

const range = (from, to) => `${formatDate(from)} to ${formatDate(to)}`

// R12: the chosen dates against the period just before, or the same dates last year.
export function PeriodComparison({ comparison, versus, onVersusChange, datesChosen }) {
  const data = comparison.data
  const columns = [
    { key: 'label', header: 'KPI' },
    { key: 'current', header: 'Current', align: 'right', render: (r) => r.format(data.current[r.key]) },
    { key: 'previous', header: 'Before', align: 'right', render: (r) => r.format(data.previous[r.key]) },
    {
      key: 'change',
      header: 'Change',
      align: 'right',
      render: (r) => <Delta change={data.change[r.key]} points={r.points} lowerIsBetter={r.lowerIsBetter} />,
    },
  ]

  return (
    <Card>
      <CardHeader
        title="Period comparison"
        description={datesChosen ? 'The dates in your filter.' : 'The last 30 days of sales. Pick dates above to compare others.'}
        actions={<Segmented label="Compare with" options={VERSUS} value={versus} onChange={onVersusChange} />}
      />
      {comparison.error ? (
        <ErrorNotice error={comparison.error} onRetry={comparison.reload} />
      ) : (
        <>
          {data && !comparison.loading && (
            <dl className="grid gap-x-4 border-b border-line px-4 py-3 text-sm sm:grid-cols-[auto_1fr]">
              <dt className="text-muted">Current</dt>
              <dd className="num text-ink">{range(data.date_from, data.date_to)}</dd>
              <dt className="text-muted">Before</dt>
              <dd className="num text-ink">{range(data.previous_from, data.previous_to)}</dd>
              {!data.comparable && (
                <dd className="text-warning sm:col-span-2">Sales are missing for part of the earlier period, so no change is shown.</dd>
              )}
            </dl>
          )}
          <DataTable
            caption="Period comparison"
            columns={columns}
            rows={data || comparison.loading ? ROWS : []}
            rowKey={(r) => r.key}
            loading={comparison.loading}
            empty={<EmptyState icon={CalendarRange} title="Nothing to compare" description="There are no sales in these dates." />}
          />
        </>
      )}
    </Card>
  )
}
