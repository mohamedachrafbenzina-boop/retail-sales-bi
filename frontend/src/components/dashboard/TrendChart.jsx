import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatAmount, formatCompact, formatDate, formatDay, formatInteger, formatMonth, formatWeekday } from '../../lib/format'
import { Card, CardHeader } from '../Card'
import { ErrorNotice } from '../ErrorNotice'
import { Skeleton } from '../Skeleton'
import { axisProps } from './chartTheme'
import { ChartTooltip } from './ChartTooltip'

const SERIES = [
  { key: 'revenue', label: 'Revenue', color: 'var(--chart-primary)' },
  { key: 'gross_margin', label: 'Gross margin', color: 'var(--chart-secondary)' },
]

function TrendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return (
    <ChartTooltip
      title={point.day ? `${formatWeekday(point.day)}, ${formatDate(point.day)}` : formatMonth(point.month)}
      note={point.partial && 'Only part of this month.'}
      rows={[
        ...SERIES.map(({ key, label, color }) => ({ label, color, value: formatAmount(point[key]) })),
        { label: 'Transactions', value: formatInteger(point.transactions) },
      ]}
    />
  )
}

// R9: revenue and gross margin per month, or per day when the sales cover two months or less.
export function TrendChart({ trend: monthly, daily }) {
  const byDay = daily.data?.length > 0
  const trend = byDay || daily.error ? daily : monthly
  const loading = daily.loading || monthly.loading
  const points = trend.data ?? []
  const fewPoints = points.length < 3 // too few for a line: draw bars
  const partial = points.filter((m) => m.partial).map((m) => formatMonth(m.month))

  return (
    <Card>
      <CardHeader
        title={byDay ? 'Daily trend' : 'Monthly trend'}
        description={`TND per ${byDay ? 'day' : 'month'}.${partial.length ? ` ${partial.join(' and ')}: not a full month.` : ''}`}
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
          {loading ? (
            <Skeleton className="h-full" />
          ) : (
            <ResponsiveContainer>
              <ComposedChart data={points} barGap={2} maxBarSize={64} margin={{ top: 8, right: 32, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey={byDay ? 'day' : 'month'} tickFormatter={byDay ? formatDay : formatMonth} minTickGap={32} tickMargin={8} {...axisProps} />
                <YAxis tickFormatter={formatCompact} width={48} {...axisProps} />
                <Tooltip content={<TrendTooltip />} cursor={fewPoints ? { fill: 'transparent' } : { stroke: 'var(--chart-muted)' }} />
                {SERIES.map(({ key, label, color }) => fewPoints ? (
                  <Bar key={key} dataKey={key} name={label} fill={color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                ) : (
                  <Line
                    key={key}
                    dataKey={key}
                    name={label}
                    stroke={color}
                    strokeWidth={2}
                    type="linear"
                    dot={false}
                    activeDot={{ r: 4, fill: color, stroke: 'var(--bg-surface)', strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                ))}
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </Card>
  )
}
