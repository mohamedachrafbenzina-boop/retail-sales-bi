import { CircleAlert, Download, FileCheck2, FileSpreadsheet, FileWarning, UploadCloud, Wrench, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '../components/Button'
import { Card, CardHeader } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { Dialog, DialogFooter } from '../components/Dialog'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { SelectField, TextField } from '../components/Field'
import { Kpi, KpiStrip } from '../components/KpiStrip'
import { PageHeader } from '../components/PageHeader'
import { SourceFiles } from '../components/SourceFiles'
import { LoadStatus, Status } from '../components/Status'
import { useToast } from '../components/Toast'
import { apiDownload, apiFetch } from '../lib/api'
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
  corrected: { label: 'Corrected', help: 'Fixed by an analyst and loaded.', tone: 'success' },
}
const errorLabel = (type) => ERROR_TYPES[type]?.label ?? type
const errorTone = (type) => ERROR_TYPES[type]?.tone ?? 'danger'
const canFix = (row) => row.fields && row.error_type !== 'corrected' && row.error_type !== 'file_error'

// The columns of a sales file (etl/source_format.py), grouped for the correction form.
const ROW_FIELDS = [
  ['Sale', [['transaction_id', 'Transaction ID'], ['sale_date', 'Date', 'YYYY-MM-DD'], ['sale_time', 'Time', 'HH:MM:SS'], ['is_return', 'Return?', '1 for a return, else 0']]],
  ['Store', [['store_code', 'Store code'], ['store_name', 'Store name'], ['city', 'City']]],
  ['Product', [['product_code', 'Product code'], ['product_name', 'Product name'], ['category', 'Category']]],
  ['Amounts', [['quantity', 'Quantity', 'Negative only for a return'], ['unit_price', 'Unit price'], ['unit_cost', 'Unit cost'], ['discount_amount', 'Discount', '0 if none']]],
]
const FIELD_NAMES = ROW_FIELDS.flatMap(([, fields]) => fields.map(([name]) => name))

// Error messages start with the column name ("quantity is 0."): find which field to highlight.
const fieldInMessage = (message) => FIELD_NAMES.find((name) => message.startsWith(`${name} `)) ?? null

function FixRowDialog({ row, onClose, onFixed }) {
  const toast = useToast()
  const [values, setValues] = useState(row.fields)
  const [problem, setProblem] = useState(row.error_message)
  const [saving, setSaving] = useState(false)
  const problemField = fieldInMessage(problem)

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    try {
      await apiFetch(`/etl/errors/${row.error_id}/correct`, { method: 'POST', body: { values } })
      toast.success('Row corrected and loaded', `Line ${row.source_line} is now in the sales data.`)
      onFixed()
    } catch (error) {
      // Still not valid: show the new reason on the form, keep the dialog open.
      setProblem(error.message)
      setSaving(false)
      const field = fieldInMessage(error.message)
      if (field) event.target.querySelector(`[name="${field}"]`)?.focus()
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Fix line ${row.source_line}`}
      description="Correct the values, then load the row. It goes through the same checks as an import."
      className="max-w-3xl"
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="max-h-[65vh] space-y-4 overflow-y-auto p-4">
          <p className="flex items-start gap-2 rounded-md border border-negative px-3 py-2 text-sm text-negative" role="alert">
            <CircleAlert className="h-5 w-4 shrink-0" aria-hidden="true" />
            {problem}
          </p>
          {ROW_FIELDS.map(([group, fields]) => (
            <fieldset key={group}>
              <legend className="label-micro mb-2">{group}</legend>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {fields.map(([name, label, hint]) => (
                  <TextField
                    key={name}
                    mono
                    name={name}
                    label={label}
                    hint={hint}
                    value={values[name]}
                    onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
                    error={problemField === name ? 'Fix this value.' : undefined}
                    autoComplete="off"
                  />
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" icon={FileCheck2} loading={saving}>
            Load corrected row
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}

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
      <div className="p-4">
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
          className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed px-6 py-8 text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${
            dragging ? 'border-ink bg-subtle' : fileError ? 'border-negative' : 'border-control hover:border-ink hover:bg-subtle'
          }`}
        >
          <UploadCloud className="size-5 text-secondary" aria-hidden="true" />
          <span className="mt-3 text-sm font-semibold text-ink">Drop a file here, or click to choose</span>
          <span className="num mt-1 text-sm text-muted">.csv, .xlsx</span>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED.join(',')}
            className="sr-only"
            onChange={(e) => choose(e.target.files[0])}
            aria-describedby="import-file-message"
          />
        </label>

        <div id="import-file-message" className="mt-3 empty:hidden">
          {fileError && (
            <p className="flex items-center gap-2 text-sm text-negative" role="alert">
              <CircleAlert className="size-4" aria-hidden="true" />
              {fileError}
            </p>
          )}
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-canvas px-3 py-2">
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <FileSpreadsheet className="size-4 shrink-0 text-secondary" aria-hidden="true" />
                <span className="num truncate">{file.name}</span>
                <span className="num whitespace-nowrap text-muted">{(file.size / 1024).toFixed(0)} KB</span>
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

// R5: every row of the file must end up either loaded or rejected.
function Reconciliation({ load }) {
  const balanced = load.rows_read === load.rows_loaded + load.rows_rejected
  const cells = [
    ['Rows read', load.rows_read],
    ['Loaded', load.rows_loaded],
    ['Rejected', load.rows_rejected],
  ]
  return (
    <dl className="flex flex-wrap items-end gap-x-8 gap-y-3 border-b border-line px-4 py-3">
      {cells.map(([label, value]) => (
        <div key={label}>
          <dt className="label-micro">{label}</dt>
          <dd className="num text-base text-ink">{formatInteger(value)}</dd>
        </div>
      ))}
      <div>
        <dt className="label-micro">Reconciliation</dt>
        <dd className="text-sm leading-6">
          <Status tone={balanced ? 'success' : 'danger'}>
            {balanced ? 'Loaded + rejected = read' : 'Rows are missing: import the file again'}
          </Status>
        </dd>
      </div>
      <div>
        <dt className="label-micro">Status</dt>
        <dd className="text-sm leading-6">
          <LoadStatus status={load.status} />
        </dd>
      </div>
    </dl>
  )
}

function ErrorReport({ loads, selectedId, onSelect, onCorrected }) {
  const errors = useApiData(selectedId ? `/etl/loads/${selectedId}/errors` : null)
  const [fixing, setFixing] = useState(null)
  const [exporting, setExporting] = useState(false)
  const toast = useToast()
  const load = loads.find((l) => l.load_id === selectedId)
  const rows = errors.data ?? []
  const counts = rows.reduce((all, row) => ({ ...all, [row.error_type]: (all[row.error_type] ?? 0) + 1 }), {})

  async function exportCsv() {
    setExporting(true)
    const fileName = `errors_${load.file_name.replace(/\.\w+$/, '')}.csv`
    try {
      await apiDownload(`/etl/loads/${selectedId}/errors/export`, fileName)
      toast.success('Error report exported', fileName)
    } catch (error) {
      toast.error('Couldn’t export the error report', error.message)
    } finally {
      setExporting(false)
    }
  }

  const columns = [
    { key: 'source_line', header: 'Line', align: 'right' },
    {
      key: 'error_type',
      header: 'Problem',
      render: (r) => <Status tone={errorTone(r.error_type)}>{errorLabel(r.error_type)}</Status>,
      className: 'whitespace-nowrap',
    },
    { key: 'error_message', header: 'What’s wrong', className: 'min-w-72 max-w-[60ch]' },
    {
      // Before the raw row so it stays on screen when the table scrolls sideways.
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      render: (r) =>
        canFix(r) && (
          <Button size="sm" variant="secondary" icon={Wrench} onClick={() => setFixing(r)} aria-label={`Fix line ${r.source_line}`}>
            Fix
          </Button>
        ),
    },
    {
      key: 'raw_data',
      header: 'Original row',
      render: (r) => (
        <code className="block max-w-56 truncate num text-muted" title={r.raw_data}>
          {r.raw_data}
        </code>
      ),
    },
  ]

  return (
    <Card>
      <CardHeader
        title="Error report"
        description="Rows that were rejected during a load, and why. Fix a row to load it."
        actions={
          loads.length > 0 && (
            <>
              <SelectField
                label="Load"
                className="w-full sm:w-72 [&_label]:sr-only"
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
              <Button variant="secondary" icon={Download} loading={exporting} disabled={!rows.length} onClick={exportCsv}>
                Export CSV
              </Button>
            </>
          )
        }
      />
      {load && <Reconciliation load={load} />}
      {Object.keys(counts).length > 0 && (
        <ul className="flex flex-wrap gap-x-6 gap-y-1 border-b border-line px-4 py-3" aria-label="Errors by type">
          {Object.entries(counts).map(([type, count]) => (
            <li key={type} title={ERROR_TYPES[type]?.help}>
              <Status tone={errorTone(type)}>
                {errorLabel(type)} <span className="num">{formatInteger(count)}</span>
              </Status>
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
      {fixing && (
        <FixRowDialog
          key={fixing.error_id}
          row={fixing}
          onClose={() => setFixing(null)}
          onFixed={() => {
            setFixing(null)
            errors.reload()
            onCorrected()
          }}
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

      <KpiStrip label="Imports">
        <Kpi label="Files imported" loading={loads.loading} value={formatInteger(loadList.length)} detail="Last 50 loads" />
        <Kpi label="Rows loaded" loading={loads.loading} value={formatInteger(totals.loaded)} detail="Now in the sales data" />
        <Kpi label="Rows rejected" loading={loads.loading} value={formatInteger(totals.rejected)} detail="See the error report" />
        <Kpi
          label="Last file, rows loaded"
          loading={loads.loading}
          value={last ? formatInteger(last.rows_loaded) : '—'}
          detail={last ? <LoadStatus status={last.status} /> : 'Nothing imported yet'}
        />
      </KpiStrip>

      <SourceFiles
        onImported={(loadId) => {
          setChosenId(loadId)
          loads.reload()
        }}
      />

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
        <ErrorReport loads={loadList} selectedId={selectedId} onSelect={setChosenId} onCorrected={loads.reload} />
      )}
    </div>
  )
}
