import { FolderInput, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../components/Button'
import { Card, CardHeader } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { PageHeader } from '../components/PageHeader'
import { RecordDialog } from '../components/RecordDialog'
import { Status } from '../components/Status'
import { useToast } from '../components/Toast'
import { apiFetch } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { useApiData } from '../lib/useApiData'

const TYPES = { csv_folder: 'CSV files', excel_folder: 'Excel files' }

const FIELDS = [
  { name: 'name', label: 'Name', required: true },
  { name: 'source_type', label: 'Files to read', options: Object.entries(TYPES) },
  { name: 'path', label: 'Folder', required: true, mono: true, hint: 'On the computer that runs the server, e.g. C:\\sales or data/generated.' },
]
const STATUS_FIELD = { name: 'is_active', label: 'Status', options: [['yes', 'On'], ['no', 'Off']], hint: 'The Data Analyst only sees sources that are on.' }

// R3: the folders sales files come from (Admin only). The analyst imports from them on /analyst.
export default function SourcesPage() {
  const toast = useToast()
  const sources = useApiData('/sources')
  const [editing, setEditing] = useState(null) // a source, or {} for a new one
  const isNew = editing && !editing.source_id

  async function save({ is_active, ...values }) {
    if (isNew) await apiFetch('/sources', { method: 'POST', body: values })
    else await apiFetch(`/sources/${editing.source_id}`, { method: 'PATCH', body: { ...values, is_active: is_active === 'yes' } })
    toast.success(isNew ? 'Data source added' : 'Data source saved', values.name)
    setEditing(null)
    sources.reload()
  }

  const columns = [
    { key: 'name', header: 'Name', className: 'font-medium' },
    { key: 'source_type', header: 'Files', render: (s) => TYPES[s.source_type], className: 'whitespace-nowrap' },
    { key: 'path', header: 'Folder', className: 'num break-all min-w-48 text-secondary' },
    { key: 'is_active', header: 'Status', render: (s) => <Status tone={s.is_active ? 'success' : 'neutral'}>{s.is_active ? 'On' : 'Off'}</Status> },
    { key: 'updated_at', header: 'Last change', render: (s) => formatDateTime(s.updated_at), className: 'num whitespace-nowrap text-secondary' },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (s) => (
        <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}>
          Edit
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title="Data sources" description="The folders where the stores’ sales files arrive." />
      <Card>
        <CardHeader
          title="Folders"
          description="The Data Analyst sees the new files of each folder on the Import page, and loads them from there."
          actions={
            <Button icon={Plus} onClick={() => setEditing({})}>
              Add source
            </Button>
          }
        />
        {sources.error ? (
          <ErrorNotice error={sources.error} onRetry={sources.reload} />
        ) : (
          <DataTable
            caption="Data sources"
            columns={columns}
            rows={sources.data ?? []}
            rowKey={(s) => s.source_id}
            loading={sources.loading && !sources.data}
            empty={
              <EmptyState icon={FolderInput} title="No data sources yet" description="Add the folder where sales files arrive. Until then, the analyst can still import files one by one." />
            }
          />
        )}
      </Card>
      {editing && (
        <RecordDialog
          title={isNew ? 'Add a data source' : `Edit ${editing.name}`}
          fields={isNew ? FIELDS : [...FIELDS, STATUS_FIELD]}
          initial={{ ...editing, is_active: editing.is_active === false ? 'no' : 'yes' }}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
