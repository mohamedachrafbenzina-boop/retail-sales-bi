import { Share2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../components/Button'
import { Card, CardHeader } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { Dialog, DialogFooter } from '../components/Dialog'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { PageHeader } from '../components/PageHeader'
import { useToast } from '../components/Toast'
import { apiFetch } from '../lib/api'
import { formatDate, formatDateTime, formatPeriod } from '../lib/format'
import { useApiData } from '../lib/useApiData'

function periodText({ date_from, date_to }) {
  if (date_from && date_to) return formatPeriod(date_from, date_to)
  if (date_from) return `From ${formatDate(date_from)}`
  if (date_to) return `Until ${formatDate(date_to)}`
  return 'All dates'
}

// R8: the dashboards the analyst shared. The manager opens them, the analyst can also remove them.
export default function PublishedPage() {
  const { user } = useAuth()
  const toast = useToast()
  const dashboards = useApiData('/dashboards')
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)
  const isAnalyst = user.role === 'analyst'

  async function unpublish() {
    setBusy(true)
    try {
      await apiFetch(`/dashboards/${removing.dashboard_id}`, { method: 'DELETE' })
      toast.success('Dashboard unpublished', removing.name)
    } catch (error) {
      toast.error('Couldn’t unpublish the dashboard', error.message)
    } finally {
      setBusy(false)
      setRemoving(null)
      dashboards.reload()
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Name',
      className: 'min-w-48',
      render: (d) => (
        <Link to={`/dashboard?published=${d.dashboard_id}`} className="font-medium underline underline-offset-4 hover:text-secondary">
          {d.name}
        </Link>
      ),
    },
    {
      key: 'filters',
      header: 'Shows',
      className: 'min-w-48',
      render: (d) => (
        <>
          <p className="num">{periodText(d)}</p>
          <p className="text-xs text-muted">
            {d.store_name ?? 'All stores'}, {d.category ?? 'all categories'}
          </p>
        </>
      ),
    },
    {
      key: 'published_by',
      header: 'Published by',
      className: 'whitespace-nowrap',
      render: (d) => (
        <>
          <p>{d.published_by}</p>
          <p className="num text-xs text-muted">{formatDateTime(d.published_at)}</p>
        </>
      ),
    },
    ...(isAnalyst
      ? [
          {
            key: 'actions',
            header: <span className="sr-only">Actions</span>,
            align: 'right',
            render: (d) => (
              <Button size="sm" variant="danger" icon={Trash2} onClick={() => setRemoving(d)} aria-label={`Unpublish ${d.name}`}>
                Unpublish
              </Button>
            ),
          },
        ]
      : []),
  ]

  return (
    <div className="space-y-6">
      <PageHeader title="Published dashboards" description="Views of the dashboard chosen by the Data Analyst. Open one to see it with its filters already set." />
      <Card>
        <CardHeader title="Dashboards" description="Newest first. The numbers are always up to date." />
        {dashboards.error ? (
          <ErrorNotice error={dashboards.error} onRetry={dashboards.reload} />
        ) : (
          <DataTable
            caption="Published dashboards"
            columns={columns}
            rows={dashboards.data ?? []}
            rowKey={(d) => d.dashboard_id}
            loading={dashboards.loading && !dashboards.data}
            empty={
              <EmptyState
                icon={Share2}
                title="Nothing published yet"
                description={
                  isAnalyst
                    ? 'Open the executive dashboard, choose the filters, then press Publish.'
                    : 'When a Data Analyst publishes a dashboard, it appears here. Until then, use the executive dashboard.'
                }
              />
            }
          />
        )}
      </Card>
      {removing && (
        <Dialog open onClose={() => setRemoving(null)} title={`Unpublish ${removing.name}?`} description="Sales Managers will no longer see it. No sales data is deleted.">
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRemoving(null)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" icon={Trash2} onClick={unpublish} loading={busy}>
              Unpublish
            </Button>
          </DialogFooter>
        </Dialog>
      )}
    </div>
  )
}
