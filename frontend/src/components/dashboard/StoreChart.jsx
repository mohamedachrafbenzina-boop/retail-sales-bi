import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatAmount, formatCompact, formatPercent } from '../../lib/format'
import { Card, CardHeader } from '../Card'
import { ErrorNotice } from '../ErrorNotice'
import { Skeleton } from '../Skeleton'
import { axisProps } from './chartTheme'
import { ChartTooltip } from './ChartTooltip'

function StoreTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const store = payload[0].payload
  return (
    <ChartTooltip
      title={store.store_name}
      rows={[
        { label: 'Revenue', value: formatAmount(store.revenue) },
        { label: 'Margin', value: formatPercent(store.margin_pct) },
      ]}
    />
  )
}

// R10: click a store to filter the whole dashboard by it; click it again to clear.
// Keyboard users do the same with the store names in the ranking table.
export function StoreChart({ stores, selected, onSelect }) {
  const rows = (stores.data ?? []).map((store) => ({
    ...store,
    fill: !selected || store.store_code === selected ? 'var(--chart-primary)' : 'var(--chart-muted)',
  }))

  return (
    <Card>
      <CardHeader title="Store comparison" description="Revenue in TND. Click a store to filter the dashboard by it." />
      {stores.error ? (
        <ErrorNotice error={stores.error} onRetry={stores.reload} />
      ) : (
        <div className="h-80 p-4 xl:h-104">
          {stores.loading ? (
            <Skeleton className="h-full" />
          ) : (
            <ResponsiveContainer>
              <BarChart
                layout="vertical"
                data={rows}
                margin={{ top: 0, right: 16, bottom: 0, left: 0 }}
              >
                <XAxis type="number" tickFormatter={formatCompact} {...axisProps} />
                <YAxis
                  type="category"
                  dataKey="store_name"
                  width={116}
                  interval={0}
                  {...axisProps}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 13 }}
                />
                <Tooltip content={<StoreTooltip />} cursor={{ fill: 'var(--bg-subtle)' }} />
                <Bar
                  dataKey="revenue"
                  barSize={24}
                  radius={[0, 2, 2, 0]}
                  isAnimationActive={false}
                  className="cursor-pointer"
                  // The invisible background makes the whole row clickable, not only the bar.
                  background={{ fill: 'transparent' }}
                  onClick={(bar) => onSelect(bar.payload.store_code)}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </Card>
  )
}
