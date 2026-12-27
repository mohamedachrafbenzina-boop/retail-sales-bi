import { RotateCcw } from 'lucide-react'
import { useApiData } from '../../lib/useApiData'
import { Button } from '../Button'
import { Card } from '../Card'
import { SelectField, TextField } from '../Field'

// R13: date range, store and category. They apply to everything below and to the exports.
export function DashboardFilters({ filters, rangeError, onChange, onReset }) {
  const stores = useApiData('/dimensions/stores')
  const categories = useApiData('/dimensions/categories')
  const set = (field) => (event) => onChange({ ...filters, [field]: event.target.value })

  return (
    <Card className="p-4">
      <form
        className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-start"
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
              {s.is_active ? '' : ' (closed)'}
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
          onClick={onReset}
          disabled={!Object.values(filters).some(Boolean)}
          className="col-span-2 justify-self-end lg:col-span-1 lg:mt-6"
        >
          Reset
        </Button>
      </form>
    </Card>
  )
}
