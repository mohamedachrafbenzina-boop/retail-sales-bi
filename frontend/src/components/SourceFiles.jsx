import { FileCheck2, UploadCloud } from 'lucide-react'
import { useState } from 'react'
import { apiFetch } from '../lib/api'
import { formatInteger } from '../lib/format'
import { useApiData } from '../lib/useApiData'
import { Button } from './Button'
import { Card, CardHeader } from './Card'
import { DataTable } from './DataTable'
import { EmptyState } from './EmptyState'
import { ErrorNotice } from './ErrorNotice'
import { SelectField } from './Field'
import { Status } from './Status'
import { useToast } from './Toast'

// R3 + R4: the files waiting in the Admin's data sources. Hidden when no source is on.
export function SourceFiles({ onImported }) {
  const sources = useApiData('/sources')
  const active = (sources.data ?? []).filter((s) => s.is_active)
  const [chosenId, setChosenId] = useState(null)
  const source = active.find((s) => s.source_id === chosenId) ?? active[0]

  if (sources.error)
    return (
      <Card>
        <ErrorNotice error={sources.error} onRetry={sources.reload} />
      </Card>
    )
  if (!source) return null
  return <FileList key={source.source_id} source={source} sources={active} onChoose={setChosenId} onImported={onImported} />
}

function FileList({ source, sources, onChoose, onImported }) {
  const toast = useToast()
  const files = useApiData(`/sources/${source.source_id}/files`)
  const [progress, setProgress] = useState(null) // { name, done, total } while importing

  const waiting = (files.data ?? []).filter((f) => f.state !== 'loaded')
  const fresh = waiting.filter((f) => f.state === 'new')
  const loadedCount = (files.data ?? []).length - waiting.length

  // One request per file, so the page can show progress and one bad file doesn't stop the others.
  async function importFiles(list) {
    let rows = 0
    let lastLoad = null
    const problems = []
    for (const [index, file] of list.entries()) {
      setProgress({ name: file.file_name, done: index, total: list.length })
      try {
        const load = await apiFetch(`/sources/${source.source_id}/import`, { method: 'POST', body: { file_name: file.file_name } })
        rows += load.rows_loaded
        lastLoad = load.load_id
        if (!load.rows_loaded) problems.push(`${file.file_name}: every row was rejected.`)
      } catch (error) {
        problems.push(`${file.file_name}: ${error.message}`)
        if (error.status !== 422) break // not about this file (server down, logged out...): stop here
      }
    }
    setProgress(null)
    const summary = `${formatInteger(rows)} rows loaded.`
    if (problems.length) toast.error(`${problems.length} of ${list.length} files not loaded`, `${problems[0]} ${summary}`)
    else toast.success(list.length === 1 ? 'File imported' : `${list.length} files imported`, summary)
    files.reload()
    onImported(lastLoad)
  }

  const columns = [
    { key: 'file_name', header: 'File', className: 'num whitespace-nowrap' },
    { key: 'size', header: 'Size', align: 'right', render: (f) => `${formatInteger(Math.ceil(f.size / 1024))} KB` },
    {
      key: 'state',
      header: 'Status',
      className: 'whitespace-nowrap',
      render: (f) => <Status tone={f.state === 'new' ? 'warning' : 'danger'}>{f.state === 'new' ? 'New' : 'Tried, not loaded'}</Status>,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (f) => (
        <Button size="sm" variant="secondary" disabled={Boolean(progress)} onClick={() => importFiles([f])} aria-label={`Import ${f.file_name}`}>
          {f.state === 'new' ? 'Import' : 'Try again'}
        </Button>
      ),
    },
  ]

  return (
    <Card>
      <CardHeader
        title="Files waiting in the data sources"
        description={
          progress ? (
            <span role="status">
              Importing <span className="num">{progress.name}</span> (<span className="num">{progress.done + 1}</span> of{' '}
              <span className="num">{progress.total}</span>). Stay on this page.
            </span>
          ) : (
            <>
              <span className="num">{formatInteger(fresh.length)}</span> new, <span className="num">{formatInteger(loadedCount)}</span> already loaded.
            </>
          )
        }
        actions={
          <>
            {sources.length > 1 && (
              <SelectField
                label="Data source"
                className="w-full sm:w-56 [&_label]:sr-only"
                value={source.source_id}
                disabled={Boolean(progress)}
                onChange={(e) => onChoose(Number(e.target.value))}
              >
                {sources.map((s) => (
                  <option key={s.source_id} value={s.source_id}>
                    {s.name}
                  </option>
                ))}
              </SelectField>
            )}
            <Button icon={UploadCloud} loading={Boolean(progress)} disabled={!fresh.length} onClick={() => importFiles(fresh)}>
              Import new files
            </Button>
          </>
        }
      />
      {files.error ? (
        <ErrorNotice error={files.error} onRetry={files.reload} />
      ) : (
        <div className="max-h-96 overflow-y-auto">
          <DataTable
            caption="Files waiting"
            columns={columns}
            rows={waiting}
            rowKey={(f) => f.file_name}
            loading={files.loading && !files.data}
            empty={<EmptyState icon={FileCheck2} title="Nothing waiting" description="Every file in this folder is already loaded." />}
          />
        </div>
      )}
    </Card>
  )
}
