import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatAmount, formatCompact, formatInteger, formatMonth } from '../../lib/format'
import { Card, CardHeader } from '../Card'
import { ErrorNotice } from '../ErrorNotice'
import { Skeleton } from '../Skeleton'
import { axisProps } from './chartTheme'
import { ChartTooltip } from './ChartTooltip'

const SERIES = [
  { key: 'revenue', label: 'Revenue', color: 'var(--chart-primary)' },
  { key: 'gross_margin', label: 'Gross margin', color: 'var(--chart-secondary)' },
]

function MonthTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const month = payload[0].payload
  return (
    <ChartTooltip
      title={formatMonth(month.month)}
      note={month.partial && 'Only part of this month.'}
      rows={[
        ...SERIES.map(({ key, label, color }) => ({ label, color, value: formatAmount(month[key]) })),
        { label: 'Transactions', value: formatInteger(month.transactions) },
      ]}
    />
  )
}

// R9: revenue and gross margin per month.
export function TrendChart({ trend }) {
  const months = trend.data ?? []
  const partial = months.filter((m) => m.partial).map((m) => formatMonth(m.month))

  return (
    <Card>
      <CardHeader
        title="Monthly trend"
        description={`TND per month.${partial.length ? ` ${partial.join(' and ')}: not a full month.` : ''}`}
        actions={
          <ul className="flex gap-4 text-sm text-secondary">
            {SERIES.map(({ key, label, color }) => (
              <li key={key} className="flex items-center gap-2">
                <span className="h-0.5 w-4" style={{ background: color }} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        }
      />
      {trend.error ? (
        <ErrorNotice error={trend.error} onRetry={trend.reload} />
      ) : (
        <div className="h-72 p-4">
          {trend.loading ? (
            <Skeleton className="h-full" />
          ) : (
            <ResponsiveContainer>
              <LineChart data={months} margin={{ top: 8, right: 32, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="month" tickFormatter={formatMonth} minTickGap={32} tickMargin={8} {...axisProps} />
                <YAxis tickFormatter={formatCompact} width={48} {...axisProps} />
                <Tooltip content={<MonthTooltip />} cursor={{ stroke: 'var(--chart-muted)' }} />
                {SERIES.map(({ key, label, color }) => (
                  <Line
                    key={key}
                    dataKey={key}
                    name={label}
                    stroke={color}
                    strokeWidth={2}
                    type="linear"
                    // One or two months draw no visible line: show the points.
                    dot={months.length < 3 && { r: 4, fill: color, strokeWidth: 0 }}
                    activeDot={{ r: 4, fill: color, stroke: 'var(--bg-surface)', strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </Card>
  )
}
