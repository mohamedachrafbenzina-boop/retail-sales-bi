import { Package, Pencil, Plus, Store } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../components/Button'
import { Card, CardHeader } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { TextField } from '../components/Field'
import { PageHeader } from '../components/PageHeader'
import { RecordDialog } from '../components/RecordDialog'
import { Segmented } from '../components/Segmented'
import { Status } from '../components/Status'
import { useToast } from '../components/Toast'
import { apiFetch } from '../lib/api'
import { formatInteger } from '../lib/format'
import { useApiData } from '../lib/useApiData'

// The two lists work the same way: only their names, columns and form fields differ.
const KINDS = {
  stores: {
    one: 'store',
    icon: Store,
    id: 'store_key',
    code: 'store_code',
    name: 'store_name',
    activeLabel: 'Open',
    inactiveLabel: 'Closed',
    details: [['city', 'City'], ['region', 'Region']],
  },
  products: {
    one: 'product',
    icon: Package,
    id: 'product_key',
    code: 'product_code',
    name: 'product_name',
    activeLabel: 'On sale',
    inactiveLabel: 'Discontinued',
    details: [['category', 'Category'], ['brand', 'Brand']],
  },
}

// R6: the stores and products behind the sales (Data Analyst only).
export default function CatalogPage() {
  const [kind, setKind] = useState('stores')
  return (
    <div className="space-y-6">
      <PageHeader
        title="Stores & products"
        description="Correct names, cities and categories. The dashboard uses them right away."
        actions={
          <Segmented
            label="List"
            options={[
              { value: 'stores', label: 'Stores', icon: Store },
              { value: 'products', label: 'Products', icon: Package },
            ]}
            value={kind}
            onChange={setKind}
          />
        }
      />
      <CatalogList key={kind} path={kind} kind={KINDS[kind]} />
    </div>
  )
}

function CatalogList({ path, kind }) {
  const toast = useToast()
  const list = useApiData(`/dimensions/${path}`)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(null) // a row, or {} for a new one

  const all = list.data ?? []
  const wanted = search.trim().toLowerCase()
  const rows = all.filter((row) =>
    [kind.code, kind.name, ...kind.details.map(([field]) => field)].some((field) => row[field]?.toLowerCase().includes(wanted)),
  )
  const isNew = editing && !editing[kind.id]

  const fields = [
    isNew && { name: kind.code, label: 'Code', required: true, code: true, mono: true, hint: 'As written in the sales files. It can’t be changed later.' },
    { name: kind.name, label: 'Name', required: true },
    ...kind.details.map(([name, label]) => ({
      name,
      label,
      required: name === 'category',
      suggestions: [...new Set(all.map((row) => row[name]).filter(Boolean))].sort(),
    })),
    !isNew && { name: 'is_active', label: 'Status', options: [['yes', kind.activeLabel], ['no', kind.inactiveLabel]], hint: 'Past sales always stay in the dashboard.' },
  ].filter(Boolean)

  async function save({ is_active, ...values }) {
    if (isNew) await apiFetch(`/dimensions/${path}`, { method: 'POST', body: values })
    else await apiFetch(`/dimensions/${path}/${editing[kind.id]}`, { method: 'PATCH', body: { ...values, is_active: is_active === 'yes' } })
    toast.success(isNew ? `New ${kind.one} added` : `Changes to the ${kind.one} saved`, values[kind.name])
    setEditing(null)
    list.reload()
  }

  const columns = [
    { key: kind.code, header: 'Code', className: 'num whitespace-nowrap text-secondary' },
    { key: kind.name, header: 'Name', className: 'font-medium' },
    ...kind.details.map(([key, header]) => ({ key, header, render: (row) => row[key] ?? '—', className: 'text-secondary' })),
    {
      key: 'is_active',
      header: 'Status',
      className: 'whitespace-nowrap',
      render: (row) => (
        <Status tone={row.is_active ? 'success' : 'neutral'}>{row.is_active ? kind.activeLabel : kind.inactiveLabel}</Status>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (row) => (
        <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(row)} aria-label={`Edit ${row[kind.name]}`}>
          Edit
        </Button>
      ),
    },
  ]

  return (
    <Card>
      <CardHeader
        title={path === 'stores' ? 'Stores' : 'Products'}
        description={
          <>
            <span className="num">{formatInteger(rows.length)}</span> shown. An import adds the ones it doesn’t know yet.
          </>
        }
        actions={
          <>
            <TextField
              label="Search"
              type="search"
              placeholder="Search"
              className="w-48 [&_label]:sr-only"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button icon={Plus} onClick={() => setEditing({})} disabled={!list.data}>
              Add {kind.one}
            </Button>
          </>
        }
      />
      {list.error ? (
        <ErrorNotice error={list.error} onRetry={list.reload} />
      ) : (
        <DataTable
          caption={path}
          columns={columns}
          rows={rows}
          rowKey={(row) => row[kind.id]}
          loading={list.loading && !list.data}
          empty={
            wanted ? (
              <EmptyState icon={kind.icon} title={`No ${kind.one} matches “${search.trim()}”`} description="Try a code, a name or another word." />
            ) : (
              <EmptyState icon={kind.icon} title={`No ${path} yet`} description="They are added when you import a sales file." />
            )
          }
        />
      )}
      {editing && (
        <RecordDialog
          title={isNew ? `Add a ${kind.one}` : `Edit ${editing[kind.code]}`}
          description={isNew ? undefined : 'The code can’t be changed: the sales files use it.'}
          fields={fields}
          initial={{ ...editing, is_active: editing.is_active === false ? 'no' : 'yes' }}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </Card>
  )
}
