import { Database } from 'lucide-react'
import { useState } from 'react'
import { Card } from '../components/Card'
import { DashboardFilters } from '../components/dashboard/DashboardFilters'
import { ExportButtons } from '../components/dashboard/ExportButtons'
import { PeriodComparison } from '../components/dashboard/PeriodComparison'
import { ProductRanking, StoreRanking } from '../components/dashboard/Rankings'
import { StoreChart } from '../components/dashboard/StoreChart'
import { TrendChart } from '../components/dashboard/TrendChart'
import { Delta } from '../components/Delta'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { Kpi, KpiStrip } from '../components/KpiStrip'
import { PageHeader } from '../components/PageHeader'
import { toQuery } from '../lib/api'
import { formatAmount, formatDecimal, formatInteger, formatPercent } from '../lib/format'
import { useApiData } from '../lib/useApiData'

const NO_FILTERS = { date_from: '', date_to: '', store: '', category: '' }

export default function DashboardPage() {
  const [filters, setFilters] = useState(NO_FILTERS)
  const [versus, setVersus] = useState('previous')

  const rangeError =
    filters.date_from && filters.date_to && filters.date_from > filters.date_to ? 'The start date is after the end date.' : ''
  const load = (path, params) => (rangeError ? null : `/kpis/${path}${toQuery(params)}`)

  const summary = useApiData(load('summary', filters))
  const trend = useApiData(load('trend', filters))
  const comparison = useApiData(load('comparison', { ...filters, versus }))
  const products = useApiData(load('products', filters))
  // Without the store filter, so the other stores stay visible to compare and click.
  const stores = useApiData(load('stores', { ...filters, store: '' }))

  const kpi = summary.data
  const filtered = Object.values(filters).some(Boolean)
  const datesChosen = Boolean(filters.date_from || filters.date_to)
  const noData = !summary.loading && kpi?.transactions === 0
  const toggleStore = (code) => setFilters((f) => ({ ...f, store: f.store === code ? '' : code }))

  // With dates chosen, each KPI also shows its change against the earlier period.
  const detail = (key, text) => (
    <>
      {datesChosen && comparison.data?.comparable && (
        <p>
          <Delta change={comparison.data.change[key]} />{' '}
          <span className="text-muted">vs {versus === 'year' ? 'last year' : 'previous period'}</span>
        </p>
      )}
      <p>{text}</p>
    </>
  )
  const number = (text) => <span className="num">{text}</span>

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive dashboard"
        description="Revenue, margin and baskets across the stores."
        actions={<ExportButtons filters={filters} disabled={Boolean(rangeError)} />}
      />

      <DashboardFilters
        filters={filters}
        rangeError={rangeError}
        onChange={setFilters}
        onReset={() => setFilters(NO_FILTERS)}
      />

      {summary.error ? (
        <Card>
          <ErrorNotice error={summary.error} onRetry={summary.reload} />
        </Card>
      ) : (
        <KpiStrip label="Key figures">
          <Kpi label="Revenue, TND" loading={summary.loading} value={formatAmount(kpi?.revenue)} detail={detail('revenue', <>{number(formatInteger(kpi?.quantity))} units sold</>)} />
          <Kpi label="Gross margin, TND" loading={summary.loading} value={formatAmount(kpi?.gross_margin)} detail={detail('gross_margin', <>{number(formatPercent(kpi?.margin_pct))} of revenue</>)} />
          <Kpi label="Transactions" loading={summary.loading} value={formatInteger(kpi?.transactions)} detail={detail('transactions', <>{number(formatDecimal(kpi?.units_per_transaction, 1))} units per basket</>)} />
          <Kpi label="Avg basket, TND" loading={summary.loading} value={formatAmount(kpi?.average_basket)} detail={detail('average_basket', <>{number(formatPercent(kpi?.return_rate))} return rate</>)} />
        </KpiStrip>
      )}

      {noData ? (
        <Card>
          <EmptyState
            icon={Database}
            title={filtered ? 'No sales match these filters' : 'No sales data yet'}
            description={
              filtered
                ? 'Try a wider date range or another store or category.'
                : 'Once a Data Analyst imports sales files, the numbers appear here.'
            }
          />
        </Card>
      ) : (
        <>
          <TrendChart trend={trend} />
          <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
            <StoreChart stores={stores} selected={filters.store} onSelect={toggleStore} />
            <PeriodComparison comparison={comparison} versus={versus} onVersusChange={setVersus} datesChosen={datesChosen} />
          </div>
          <StoreRanking stores={stores} selected={filters.store} onSelect={toggleStore} />
          <ProductRanking products={products} />
        </>
      )}
    </div>
  )
}
