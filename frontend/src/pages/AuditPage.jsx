import { ChevronLeft, ChevronRight, RotateCcw, ScrollText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { Card, CardHeader } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { SelectField, TextField } from '../components/Field'
import { PageHeader } from '../components/PageHeader'
import { Status } from '../components/Status'
import { toQuery } from '../lib/api'
import { formatDateTime, formatInteger } from '../lib/format'
import { useApiData } from '../lib/useApiData'

const PAGE_SIZE = 50

// One entry per action in backend/audit.py ACTIONS: [status tone, label].
const ACTIONS = {
  login: ['neutral', 'Logged in'],
  login_failed: ['danger', 'Failed login'],
  user_created: ['success', 'User created'],
  user_updated: ['neutral', 'User edited'],
  user_deactivated: ['warning', 'User deactivated'],
  user_reactivated: ['success', 'User reactivated'],
  password_reset: ['warning', 'Password reset'],
  file_imported: ['success', 'File imported'],
  import_failed: ['danger', 'Import failed'],
  row_corrected: ['success', 'Row fixed'],
  dashboard_exported: ['neutral', 'Dashboard exported'],
  errors_exported: ['neutral', 'Error report exported'],
  dashboard_published: ['success', 'Dashboard published'],
  dashboard_unpublished: ['neutral', 'Dashboard unpublished'],
  source_created: ['success', 'Data source added'],
  source_updated: ['neutral', 'Data source edited'],
  store_created: ['success', 'Store added'],
  store_updated: ['neutral', 'Store edited'],
  product_created: ['success', 'Product added'],
  product_updated: ['neutral', 'Product edited'],
}

// The "What" filter: one choice can cover several actions.
const ACTION_GROUPS = {
  '': { label: 'Everything', actions: [] },
  logins: { label: 'Logins', actions: ['login', 'login_failed'] },
  login_failed: { label: 'Failed logins only', actions: ['login_failed'] },
  users: {
    label: 'User changes',
    actions: ['user_created', 'user_updated', 'user_deactivated', 'user_reactivated', 'password_reset'],
  },
  imports: { label: 'Imports', actions: ['file_imported', 'import_failed'] },
  fixes: { label: 'Row fixes', actions: ['row_corrected'] },
  catalog: {
    label: 'Stores, products, sources',
    actions: ['source_created', 'source_updated', 'store_created', 'store_updated', 'product_created', 'product_updated'],
  },
  published: { label: 'Published dashboards', actions: ['dashboard_published', 'dashboard_unpublished'] },
  exports: { label: 'Exports', actions: ['dashboard_exported', 'errors_exported'] },
}

const NO_FILTERS = { group: '', search: '', date_from: '', date_to: '' }

function ActionStatus({ action }) {
  const [tone, label] = ACTIONS[action] ?? ['neutral', action]
  return <Status tone={tone}>{label}</Status>
}

// Waits until typing stops, so the search doesn't call the API on every key.
function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

const columns = [
  {
    key: 'occurred_at',
    header: 'When',
    render: (e) => formatDateTime(e.occurred_at),
    className: 'num whitespace-nowrap text-secondary',
  },
  {
    key: 'username',
    header: 'User',
    // A failed login stores whatever was typed: cap long names, full text on hover.
    render: (e) => (
      <span className="num block max-w-36 truncate" title={e.username}>
        {e.username}
      </span>
    ),
  },
  { key: 'action_type', header: 'What', render: (e) => <ActionStatus action={e.action_type} />, className: 'whitespace-nowrap' },
  { key: 'detail', header: 'Details', className: 'min-w-72 break-words text-secondary' },
]

export default function AuditPage() {
  const [filters, setFilters] = useState(NO_FILTERS)
  const [page, setPage] = useState(0)
  const search = useDebounced(filters.search.trim())

  const rangeError =
    filters.date_from && filters.date_to && filters.date_from > filters.date_to
      ? 'The start date is after the end date.'
      : ''
  const query = toQuery({
    action: ACTION_GROUPS[filters.group].actions,
    username: search,
    date_from: filters.date_from,
    date_to: filters.date_to,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  })
  const audit = useApiData(rangeError ? null : `/audit${query}`)
  const entries = audit.data?.items ?? []
  const total = audit.data?.total ?? 0
  const loading = audit.loading || Boolean(rangeError)
  const filtered = Object.values(filters).some(Boolean)
  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1)

  const set = (field) => (event) => {
    setFilters((f) => ({ ...f, [field]: event.target.value }))
    setPage(0)
  }
  const reset = () => {
    setFilters(NO_FILTERS)
    setPage(0)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit log"
        description="Who did what, and when: logins, imports, exports and every change to users, stores, products and data sources. Newest first."
      />

      <Card className="p-4">
        <form
          className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-start"
          onSubmit={(e) => e.preventDefault()}
          aria-label="Audit log filters"
        >
          <SelectField label="What" value={filters.group} onChange={set('group')}>
            {Object.entries(ACTION_GROUPS).map(([value, group]) => (
              <option key={value} value={value}>
                {group.label}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Search"
            type="search"
            placeholder="User, file name…"
            value={filters.search}
            onChange={set('search')}
          />
          <TextField label="From" type="date" value={filters.date_from} onChange={set('date_from')} error={rangeError} />
          <TextField label="To" type="date" value={filters.date_to} onChange={set('date_to')} />
          <Button
            variant="ghost"
            icon={RotateCcw}
            onClick={reset}
            disabled={!filtered}
            className="col-span-2 justify-self-end lg:col-span-1 lg:mt-6"
          >
            Reset
          </Button>
        </form>
      </Card>

      <Card>
        <CardHeader
          title="Activity"
          description={
            audit.data && total > 0
              ? `Showing ${formatInteger(page * PAGE_SIZE + 1)}–${formatInteger(page * PAGE_SIZE + entries.length)} of ${formatInteger(total)}`
              : 'Every important action on the platform.'
          }
          actions={
            total > PAGE_SIZE && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ChevronLeft}
                  onClick={() => setPage((p) => p - 1)}
                  disabled={page === 0 || audit.loading}
                >
                  Newer
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ChevronRight}
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page >= lastPage || audit.loading}
                >
                  Older
                </Button>
              </>
            )
          }
        />
        {audit.error ? (
          <ErrorNotice error={audit.error} onRetry={audit.reload} />
        ) : (
          <DataTable
            caption="Audit log"
            columns={columns}
            rows={entries}
            rowKey={(e) => e.audit_id}
            loading={loading}
            empty={
              <EmptyState
                icon={ScrollText}
                title={filtered ? 'Nothing matches these filters' : 'No activity yet'}
                description={
                  filtered
                    ? 'Try another choice in “What”, a wider date range, or clear the search.'
                    : 'Logins, imports, exports and changes appear here as they happen.'
                }
              />
            }
          />
        )}
      </Card>
    </div>
  )
}
