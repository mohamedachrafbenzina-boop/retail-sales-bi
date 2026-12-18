import { CircleAlert, FileCheck2, FileSpreadsheet, FileWarning, Rows3, UploadCloud, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Badge, LoadStatusBadge } from '../components/Badge'
import { Button } from '../components/Button'
import { Card, CardHeader } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { SelectField } from '../components/Field'
import { KpiCard, KpiGrid } from '../components/KpiCard'
import { PageHeader } from '../components/PageHeader'
import { useToast } from '../components/Toast'
import { apiFetch } from '../lib/api'
import { formatDateTime, formatInteger, formatPeriod } from '../lib/format'
import { useApiData } from '../lib/useApiData'

const ACCEPTED = ['.csv', '.xlsx']
const MAX_BYTES = 50 * 1024 * 1024

// Plain-language names for etl_error_row.error_type.
const ERROR_TYPES = {
  duplicate: { label: 'Duplicate row', help: 'The same line appears more than once.' },
  missing_field: { label: 'Missing field', help: 'A required value is empty.' },
  invalid_date: { label: 'Invalid date', help: 'The date doesn’t exist or isn’t YYYY-MM-DD.' },
  negative_quantity: { label: 'Negative quantity', help: 'Quantity below zero on a sale that isn’t a return.' },
  invalid_number: { label: 'Invalid number', help: 'Text where a number was expected, or a value that can’t be right.' },
  file_error: { label: 'File problem', help: 'The whole file was rejected (missing columns, unreadable, failed check).' },
}
const errorLabel = (type) => ERROR_TYPES[type]?.label ?? type

function checkFile(file) {
  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  if (!ACCEPTED.includes(extension)) return `“${file.name}” isn’t a CSV or Excel file.`
  if (file.size > MAX_BYTES) return 'The file is larger than 50 MB.'
  if (file.size === 0) return 'The file is empty.'
  return ''
}

function ImportCard({ onImported }) {
  const toast = useToast()
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)

  function choose(selected) {
    if (!selected) return
    const problem = checkFile(selected)
    setFileError(problem)
    setFile(problem ? null : selected)
  }

  function clear() {
    setFile(null)
    setFileError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  async function upload() {
    const formData = new FormData()
    formData.append('file', file)
    setUploading(true)
    try {
      const load = await apiFetch('/etl/import', { method: 'POST', formData })
      const rejected = load.rows_rejected
      if (rejected) toast.info('Import finished with errors', `${formatInteger(load.rows_loaded)} rows loaded, ${formatInteger(rejected)} rejected. See the error report below.`)
      else toast.success('Import finished', `${formatInteger(load.rows_loaded)} rows loaded from ${file.name}.`)
      clear()
      onImported(load.load_id)
    } catch (error) {
      toast.error('Import failed', error.message)
      // A rejected file is still recorded as a failed load: show it in the report.
      if (error.status === 422) onImported(null)
    } finally {
      setUploading(false)
    }
  }

  return (
    <Card>
      <CardHeader title="Import sales file" description="CSV or Excel export from a store’s POS, up to 50 MB." />
      <div className="p-5">
        <label
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            choose(e.dataTransfer.files[0])
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragging ? 'border-brand bg-brand-soft' : fileError ? 'border-danger/50 bg-danger-soft/40' : 'border-line-strong hover:border-brand hover:bg-canvas'
          }`}
        >
          <UploadCloud className="size-8 text-brand" aria-hidden="true" />
          <span className="mt-3 text-sm font-semibold text-ink">Drop a file here, or click to choose</span>
          <span className="mt-1 text-sm text-muted">.csv, .xlsx</span>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED.join(',')}
            className="sr-only"
            onChange={(e) => choose(e.target.files[0])}
            aria-describedby="import-file-message"
          />
        </label>

        <div id="import-file-message" className="mt-3 min-h-6">
          {fileError && (
            <p className="flex items-center gap-1.5 text-sm text-danger" role="alert">
              <CircleAlert className="size-4" aria-hidden="true" />
              {fileError}
            </p>
          )}
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-canvas px-3 py-2">
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <FileSpreadsheet className="size-4 shrink-0 text-success" aria-hidden="true" />
                <span className="truncate font-medium">{file.name}</span>
                <span className="text-muted">{(file.size / 1024).toFixed(0)} KB</span>
              </span>
              <span className="flex gap-2">
                <Button variant="ghost" size="sm" icon={X} onClick={clear} disabled={uploading}>
                  Remove
                </Button>
                <Button size="sm" icon={UploadCloud} loading={uploading} onClick={upload}>
                  {uploading ? 'Importing…' : 'Import'}
                </Button>
              </span>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

function ErrorReport({ loads, selectedId, onSelect }) {
  const errors = useApiData(selectedId ? `/etl/loads/${selectedId}/errors` : null)
  const rows = errors.data ?? []
  const counts = rows.reduce((all, row) => ({ ...all, [row.error_type]: (all[row.error_type] ?? 0) + 1 }), {})

  const columns = [
    { key: 'source_line', header: 'Line', align: 'right' },
    {
      key: 'error_type',
      header: 'Problem',
      render: (r) => <Badge tone="danger">{errorLabel(r.error_type)}</Badge>,
    },
    { key: 'error_message', header: 'What’s wrong' },
    {
      key: 'raw_data',
      header: 'Original row',
      render: (r) => (
        <code className="block max-w-xs truncate font-mono text-xs text-muted" title={r.raw_data}>
          {r.raw_data}
        </code>
      ),
    },
  ]

  return (
    <Card>
      <CardHeader
        title="Error report"
        description="Rows that were rejected during a load, and why."
        actions={
          loads.length > 0 && (
            <SelectField
              label="Load"
              className="w-72 [&_label]:sr-only"
              value={selectedId ?? ''}
              onChange={(e) => onSelect(Number(e.target.value))}
            >
              {loads.map((l) => (
                <option key={l.load_id} value={l.load_id}>
                  {l.file_name}
                  {l.sales_from ? ` · sales ${formatPeriod(l.sales_from, l.sales_to)}` : ''} · imported{' '}
                  {formatDateTime(l.started_at)}
                </option>
              ))}
            </SelectField>
          )
        }
      />
      {Object.keys(counts).length > 0 && (
        <ul className="flex flex-wrap gap-2 border-b border-line px-5 py-3" aria-label="Errors by type">
          {Object.entries(counts).map(([type, count]) => (
            <li key={type} title={ERROR_TYPES[type]?.help}>
              <Badge tone="danger">
                {errorLabel(type)}: {formatInteger(count)}
              </Badge>
            </li>
          ))}
        </ul>
      )}
      {errors.error ? (
        <ErrorNotice error={errors.error} onRetry={errors.reload} />
      ) : (
        <DataTable
          caption="Rejected rows"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.error_id}
          loading={errors.loading}
          empty={
            selectedId ? (
              <EmptyState icon={FileCheck2} title="No rejected rows" description="Every row in this file passed validation." />
            ) : (
              <EmptyState icon={FileWarning} title="No loads yet" description="Import a file above. Any rows that fail validation will be listed here." />
            )
          }
        />
      )}
    </Card>
  )
}

export default function AnalystPage() {
  const loads = useApiData('/etl/loads')
  const [chosenId, setChosenId] = useState(null)
  const loadList = loads.data ?? []
  const selectedId = chosenId ?? loadList[0]?.load_id ?? null

  const totals = loadList.reduce(
    (sum, l) => ({ loaded: sum.loaded + l.rows_loaded, rejected: sum.rejected + l.rows_rejected }),
    { loaded: 0, rejected: 0 },
  )
  const last = loadList[0]

  return (
    <div className="space-y-6">
      <PageHeader title="Import & errors" description="Load store sales files and check what the cleaning rejected." />

      <KpiGrid>
        <KpiCard label="Files loaded" icon={FileSpreadsheet} loading={loads.loading} value={formatInteger(loadList.length)} detail="Last 50 loads" />
        <KpiCard label="Rows loaded" icon={Rows3} loading={loads.loading} value={formatInteger(totals.loaded)} detail="Into fact_sales" />
        <KpiCard label="Rows rejected" icon={FileWarning} loading={loads.loading} value={formatInteger(totals.rejected)} detail="See the error report" />
        <KpiCard
          label="Last load"
          icon={FileCheck2}
          loading={loads.loading}
          value={last ? <LoadStatusBadge status={last.status} /> : '—'}
          detail={last ? `Imported ${formatDateTime(last.started_at)}` : 'Nothing imported yet'}
        />
      </KpiGrid>

      <ImportCard
        onImported={(loadId) => {
          setChosenId(loadId)
          loads.reload()
        }}
      />

      {loads.error ? (
        <Card>
          <ErrorNotice error={loads.error} onRetry={loads.reload} />
        </Card>
      ) : (
        <ErrorReport loads={loadList} selectedId={selectedId} onSelect={setChosenId} />
      )}
    </div>
  )
}
