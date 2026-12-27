import { Package, Store } from 'lucide-react'
import { formatAmount, formatInteger, formatPercent } from '../../lib/format'
import { Card, CardHeader } from '../Card'
import { DataTable } from '../DataTable'
import { EmptyState } from '../EmptyState'
import { ErrorNotice } from '../ErrorNotice'

// R10: every store, best first. The name is a button: the keyboard way to filter by store.
export function StoreRanking({ stores, selected, onSelect }) {
  const rows = (stores.data ?? []).map((store, index) => ({ ...store, rank: index + 1 }))
  const columns = [
    { key: 'rank', header: 'No.', className: 'num w-12 text-muted' },
    {
      key: 'store_name',
      header: 'Store',
      render: (s) => (
        <button
          type="button"
          onClick={() => onSelect(s.store_code)}
          aria-pressed={s.store_code === selected}
          className="min-h-6 font-medium whitespace-nowrap underline-offset-4 hover:underline"
        >
          {s.store_name}
        </button>
      ),
    },
    { key: 'city', header: 'City', className: 'text-secondary' },
    { key: 'revenue', header: 'Revenue, TND', align: 'right', render: (s) => formatAmount(s.revenue) },
    { key: 'gross_margin', header: 'Margin, TND', align: 'right', render: (s) => formatAmount(s.gross_margin) },
    { key: 'margin_pct', header: 'Margin %', align: 'right', render: (s) => formatPercent(s.margin_pct) },
    { key: 'transactions', header: 'Transactions', align: 'right', render: (s) => formatInteger(s.transactions) },
    { key: 'average_basket', header: 'Avg basket', align: 'right', render: (s) => formatAmount(s.average_basket) },
  ]

  return (
    <Card>
      <CardHeader title="Store ranking" description="All stores by revenue. The store filter highlights a row, it doesn’t hide the others." />
      {stores.error ? (
        <ErrorNotice error={stores.error} onRetry={stores.reload} />
      ) : (
        <DataTable
          caption="Store ranking"
          columns={columns}
          rows={rows}
          rowKey={(s) => s.store_code}
          loading={stores.loading}
          isSelected={(s) => s.store_code === selected}
          empty={<EmptyState icon={Store} title="No store sales" description="No store sold anything with these filters." />}
        />
      )}
    </Card>
  )
}

const productColumns = [
  {
    key: 'product_name',
    header: 'Product',
    render: (p) => (
      <>
        <p className="font-medium">{p.product_name}</p>
        <p className="text-muted">{p.category}</p>
      </>
    ),
  },
  { key: 'revenue', header: 'Revenue, TND', align: 'right', render: (p) => formatAmount(p.revenue) },
  { key: 'margin_pct', header: 'Margin %', align: 'right', render: (p) => formatPercent(p.margin_pct) },
  { key: 'quantity', header: 'Units', align: 'right', render: (p) => formatInteger(p.quantity) },
]

// R11: top and bottom products by revenue, side by side.
export function ProductRanking({ products }) {
  const halves = [
    { title: 'Best products', description: 'Highest revenue first.', rows: products.data?.best ?? [] },
    { title: 'Worst products', description: 'Lowest revenue first.', rows: products.data?.worst ?? [] },
  ]
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {halves.map(({ title, description, rows }) => (
        <Card key={title}>
          <CardHeader title={title} description={description} />
          {products.error ? (
            <ErrorNotice error={products.error} onRetry={products.reload} />
          ) : (
            <DataTable
              caption={title}
              columns={productColumns}
              rows={rows}
              rowKey={(p) => p.product_code}
              loading={products.loading}
              empty={<EmptyState icon={Package} title="No other products" description="Too few products sold with these filters." />}
            />
          )}
        </Card>
      ))}
    </div>
  )
}
