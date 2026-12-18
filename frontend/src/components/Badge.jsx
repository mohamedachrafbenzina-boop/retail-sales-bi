const TONES = {
  neutral: 'bg-sunken text-muted',
  brand: 'bg-brand-soft text-brand',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
}

export function Badge({ tone = 'neutral', children }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>
      {children}
    </span>
  )
}

// etl_load_log.status -> badge color, short label, and what it means (shown on hover).
const LOAD_STATUS = {
  success: ['success', 'Loaded', 'Every row passed the checks and was loaded.'],
  partial: ['warning', 'Loaded, some rows rejected', 'The good rows were loaded; the bad ones are in the error report.'],
  failed: ['danger', 'Not loaded', 'Nothing was loaded: the file had a problem, or every row was rejected (for example, it was already imported).'],
  running: ['brand', 'Loading…', 'The file is being imported right now.'],
}

export function LoadStatusBadge({ status }) {
  const [tone, label, help] = LOAD_STATUS[status] ?? ['neutral', status, '']
  return (
    <span title={help}>
      <Badge tone={tone}>{label}</Badge>
    </span>
  )
}
