const TONES = {
  neutral: 'text-muted',
  success: 'text-positive',
  warning: 'text-warning',
  danger: 'text-negative',
}

// A colored dot and plain words: the color never carries the meaning alone.
export function Status({ tone = 'neutral', title, children }) {
  return (
    <span className="inline-flex items-baseline gap-2" title={title}>
      <span className={`text-xs ${TONES[tone]}`} aria-hidden="true">
        ●
      </span>
      <span>{children}</span>
    </span>
  )
}

// etl_load_log.status -> tone, short label, and what it means (shown on hover).
const LOAD_STATUS = {
  success: ['success', 'Loaded', 'Every row passed the checks and was loaded.'],
  partial: ['warning', 'Loaded, some rows rejected', 'The good rows were loaded; the bad ones are in the error report.'],
  failed: ['danger', 'Not loaded', 'Nothing was loaded: the file had a problem, or every row was rejected (for example, it was already imported).'],
  running: ['neutral', 'Loading…', 'The file is being imported right now.'],
}

export function LoadStatus({ status }) {
  const [tone, label, help] = LOAD_STATUS[status] ?? ['neutral', status, '']
  return (
    <Status tone={tone} title={help}>
      {label}
    </Status>
  )
}
