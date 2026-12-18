import { BarChart3, Coins, Database, Percent, Receipt, RotateCcw, ShoppingBasket, Trophy } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../components/Button'
import { Card, CardHeader } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { SelectField, TextField } from '../components/Field'
import { KpiCard, KpiGrid } from '../components/KpiCard'
import { PageHeader } from '../components/PageHeader'
import { toQuery } from '../lib/api'
import { formatDecimal, formatInteger, formatMoney, formatPercent } from '../lib/format'
import { useApiData } from '../lib/useApiData'

const NO_FILTERS = { date_from: '', date_to: '', store: '', category: '' }

function Filters({ filters, onChange }) {
  const stores = useApiData('/dimensions/stores')
  const categories = useApiData('/dimensions/categories')
  const set = (field) => (event) => onChange({ ...filters, [field]: event.target.value })
  const rangeError =
    filters.date_from && filters.date_to && filters.date_from > filters.date_to
      ? 'The start date is after the end date.'
      : ''
  const active = Object.values(filters).some(Boolean)

  return (
    <Card className="p-4">
      <form
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-start"
        onSubmit={(e) => e.preventDefault()}
        aria-label="Dashboard filters"
      >
        <TextField label="From" type="date" value={filters.date_from} onChange={set('date_from')} error={rangeError} />
        <TextField label="To" type="date" value={filters.date_to} onChange={set('date_to')} />
        <SelectField label="Store" value={filters.store} onChange={set('store')} disabled={stores.loading}>
          <option value="">All stores</option>
          {(stores.data ?? []).map((s) => (
            <option key={s.store_code} value={s.store_code}>
              {s.store_name}
            </option>
          ))}
        </SelectField>
        <SelectField label="Category" value={filters.category} onChange={set('category')} disabled={categories.loading}>
          <option value="">All categories</option>
          {(categories.data ?? []).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectField>
        <Button
          variant="ghost"
          icon={RotateCcw}
          onClick={() => onChange(NO_FILTERS)}
          disabled={!active}
          className="col-span-2 justify-self-end lg:col-span-1 lg:mt-[1.625rem]"
        >
          Reset
        </Button>
      </form>
    </Card>
  )
}

export default function DashboardPage() {
  const [filters, setFilters] = useState(NO_FILTERS)
  const rangeInvalid = filters.date_from && filters.date_to && filters.date_from > filters.date_to
  const summary = useApiData(rangeInvalid ? null : `/kpis/summary${toQuery(filters)}`)
  const kpi = summary.data
  const loading = summary.loading || rangeInvalid
  const noData = kpi && kpi.transactions === 0

  return (
    <div className="space-y-6">
      <PageHeader title="Executive dashboard" description="Revenue, margin and basket across all stores." />

      <Filters filters={filters} onChange={setFilters} />

      {summary.error ? (
        <Card>
          <ErrorNotice error={summary.error} onRetry={summary.reload} />
        </Card>
      ) : (
        <KpiGrid>
          <KpiCard label="Revenue" icon={Coins} loading={loading} value={formatMoney(kpi?.revenue)} detail={`${formatInteger(kpi?.quantity)} units sold`} />
          <KpiCard label="Gross margin" icon={Percent} loading={loading} value={formatMoney(kpi?.gross_margin)} detail={`${formatPercent(kpi?.margin_pct)} of revenue`} />
          <KpiCard label="Transactions" icon={Receipt} loading={loading} value={formatInteger(kpi?.transactions)} detail={`${formatDecimal(kpi?.units_per_transaction, 1)} units per basket`} />
          <KpiCard label="Average basket" icon={ShoppingBasket} loading={loading} value={formatMoney(kpi?.average_basket)} detail={`${formatPercent(kpi?.return_rate)} return rate`} />
        </KpiGrid>
      )}

      {noData && !loading && (
        <Card>
          <EmptyState
            icon={Database}
            title={Object.values(filters).some(Boolean) ? 'No sales match these filters' : 'No sales data yet'}
            description={
              Object.values(filters).some(Boolean)
                ? 'Try a wider date range or another store or category.'
                : 'Once a Data Analyst imports sales files, the numbers appear here.'
            }
          />
        </Card>
      )}

      <Card>
        <CardHeader title="Revenue trend" description="Monthly revenue for the selected filters." />
        <EmptyState icon={BarChart3} title="Chart coming soon" description="Monthly revenue trend (R9). Needs the /kpis/trend endpoint." className="min-h-64" />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Store ranking" description="Stores by revenue and margin." />
          <EmptyState icon={Trophy} title="Table coming soon" description="Store comparison (R10)." />
        </Card>
        <Card>
          <CardHeader title="Best and worst products" description="Top and bottom 10 by revenue." />
          <EmptyState icon={Trophy} title="Table coming soon" description="Product ranking (R11)." />
        </Card>
      </div>
    </div>
  )
}
