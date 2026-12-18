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

const LOAD_STATUS = {
  success: ['success', 'Success'],
  partial: ['warning', 'Partial'],
  failed: ['danger', 'Failed'],
  running: ['brand', 'Running'],
}

export function LoadStatusBadge({ status }) {
  const [tone, label] = LOAD_STATUS[status] ?? ['neutral', status]
  return <Badge tone={tone}>{label}</Badge>
}
