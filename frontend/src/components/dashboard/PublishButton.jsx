import { Share2 } from 'lucide-react'
import { useState } from 'react'
import { apiFetch } from '../../lib/api'
import { Button } from '../Button'
import { RecordDialog } from '../RecordDialog'
import { useToast } from '../Toast'

const FIELDS = [{ name: 'name', label: 'Name', required: true, hint: 'What the Sales Manager sees in the list, e.g. Sfax, November 2026.' }]

// R8: the analyst shares the dashboard with its current filters.
export function PublishButton({ filters, versus, disabled }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)

  async function publish({ name }) {
    const chosen = Object.fromEntries(Object.entries(filters).map(([key, value]) => [key, value || null]))
    await apiFetch('/dashboards', { method: 'POST', body: { name, ...chosen, compare_with: versus } })
    toast.success('Dashboard published', name)
    setOpen(false)
  }

  return (
    <>
      <Button icon={Share2} disabled={disabled} onClick={() => setOpen(true)}>
        Publish
      </Button>
      {open && (
        <RecordDialog
          title="Publish this dashboard"
          description="Sales Managers can open it with the filters you have now. The numbers stay up to date."
          fields={FIELDS}
          saveLabel="Publish"
          saveIcon={Share2}
          onSave={publish}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
