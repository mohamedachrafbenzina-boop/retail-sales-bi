import { Database } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Card } from '../components/Card'
import { DashboardFilters } from '../components/dashboard/DashboardFilters'
import { ExportButtons } from '../components/dashboard/ExportButtons'
import { PeriodComparison } from '../components/dashboard/PeriodComparison'
import { PublishButton } from '../components/dashboard/PublishButton'
import { ProductRanking, StoreRanking } from '../components/dashboard/Rankings'
import { StoreChart } from '../components/dashboard/StoreChart'
import { TrendChart } from '../components/dashboard/TrendChart'
import { Delta } from '../components/Delta'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { Kpi, KpiStrip } from '../components/KpiStrip'
import { PageHeader } from '../components/PageHeader'
import { Skeleton } from '../components/Skeleton'
import { toQuery } from '../lib/api'
import { formatAmount, formatDateTime, formatDecimal, formatInteger, formatPercent } from '../lib/format'
import { useApiData } from '../lib/useApiData'

const NO_FILTERS = { date_from: '', date_to: '', store: '', category: '' }

// /dashboard is the free dashboard; /dashboard?published=3 opens a published one (R8).
export default function DashboardPage() {
  const [params] = useSearchParams()
  const id = params.get('published')
  return /^\d+$/.test(id ?? '') ? <PublishedDashboard key={id} id={id} /> : <Dashboard key="free" />
}

function PublishedDashboard({ id }) {
  const published = useApiData(`/dashboards/${encodeURIComponent(id)}`)
  if (published.error)
    return (
      <Card>
        <ErrorNotice error={published.error} onRetry={published.reload} />
      </Card>
    )
  return published.data ? <Dashboard published={published.data} /> : <Skeleton className="h-96" />
}

function Dashboard({ published }) {
  const { user } = useAuth()
  const startFilters = published
    ? Object.fromEntries(Object.keys(NO_FILTERS).map((key) => [key, published[key] ?? '']))
    : NO_FILTERS
  const [filters, setFilters] = useState(startFilters)
  const [versus, setVersus] = useState(published?.compare_with ?? 'previous')

  const rangeError =
    filters.date_from && filters.date_to && filters.date_from > filters.date_to ? 'The start date is after the end date.' : ''
  const load = (path, params) => (rangeError ? null : `/kpis/${path}${toQuery(params)}`)

  const summary = useApiData(load('summary', filters))
  const trend = useApiData(load('trend', filters))
  const dailyTrend = useApiData(load('trend/daily', filters))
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
        title={published?.name ?? 'Executive dashboard'}
        description={
          published
            ? `Published by ${published.published_by} on ${formatDateTime(published.published_at)}.`
            : 'Revenue, margin and baskets across the stores.'
        }
        actions={
          <>
            <ExportButtons filters={filters} disabled={Boolean(rangeError)} />
            {user.role === 'analyst' && <PublishButton filters={filters} versus={versus} disabled={Boolean(rangeError)} />}
          </>
        }
      />

      <DashboardFilters
        filters={filters}
        rangeError={rangeError}
        onChange={setFilters}
        onReset={() => setFilters(startFilters)}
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
          <TrendChart trend={trend} daily={dailyTrend} />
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
