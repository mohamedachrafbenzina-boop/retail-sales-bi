import { Sigma } from 'lucide-react'
import { Card, CardHeader } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { PageHeader } from '../components/PageHeader'
import { useApiData } from '../lib/useApiData'

const columns = [
  { key: 'name', header: 'KPI', className: 'font-medium whitespace-nowrap' },
  { key: 'description', header: 'What it tells you', className: 'min-w-64 max-w-[60ch] text-secondary' },
  { key: 'formula', header: 'How it is calculated', className: 'num min-w-64' },
  { key: 'unit', header: 'Unit', className: 'num whitespace-nowrap text-secondary' },
]

// R7: the definitions come from the API, next to the code that computes them.
export default function KpiPage() {
  const kpis = useApiData('/kpis/definitions')

  return (
    <div className="space-y-6">
      <PageHeader title="KPI definitions" description="What each number on the dashboard means, and how it is calculated." />
      <Card>
        <CardHeader title="KPIs" description="The dashboard and its exports use these same formulas." />
        {kpis.error ? (
          <ErrorNotice error={kpis.error} onRetry={kpis.reload} />
        ) : (
          <DataTable
            caption="KPI definitions"
            columns={columns}
            rows={kpis.data ?? []}
            rowKey={(k) => k.key}
            loading={kpis.loading}
            empty={<EmptyState icon={Sigma} title="No KPIs defined" />}
          />
        )}
      </Card>
    </div>
  )
}
