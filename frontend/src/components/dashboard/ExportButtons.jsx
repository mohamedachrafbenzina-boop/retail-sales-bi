import { Download } from 'lucide-react'
import { useState } from 'react'
import { apiDownload, toQuery } from '../../lib/api'
import { Button } from '../Button'
import { useToast } from '../Toast'

const FORMATS = { csv: 'CSV', xlsx: 'Excel', pdf: 'PDF' }

// R14: the backend builds the file from the same numbers as the page, with the same filters.
export function ExportButtons({ filters, disabled }) {
  const toast = useToast()
  const [busy, setBusy] = useState(null)

  async function download(format) {
    setBusy(format)
    const fileName = `retail-sales_${new Date().toLocaleDateString('en-CA')}.${format}`
    try {
      await apiDownload(`/kpis/export${toQuery({ format, ...filters })}`, fileName)
      toast.success('Export ready', fileName)
    } catch (error) {
      toast.error('Couldn’t export the dashboard', error.message)
    } finally {
      setBusy(null)
    }
  }

  return Object.entries(FORMATS).map(([format, label]) => (
    <Button
      key={format}
      variant="secondary"
      icon={Download}
      loading={busy === format}
      disabled={disabled || busy !== null}
      onClick={() => download(format)}
      aria-label={`Export ${label}`}
    >
      {label}
    </Button>
  ))
}
