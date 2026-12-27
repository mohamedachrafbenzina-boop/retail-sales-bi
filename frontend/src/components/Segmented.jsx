// A small "pick one" control. options: [{ value, label, icon? }]
export function Segmented({ label, options, value, onChange, className = '' }) {
  return (
    <div role="group" aria-label={label} className={`inline-flex rounded-md border border-line bg-canvas p-1 ${className}`}>
      {options.map(({ value: option, label: text, icon: Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={`inline-flex h-8 flex-1 items-center justify-center gap-2 rounded-sm px-3 text-sm font-medium whitespace-nowrap ${
            option === value ? 'bg-subtle text-ink' : 'text-muted hover:text-ink'
          }`}
        >
          {Icon && <Icon className="size-4" aria-hidden="true" />}
          {text}
        </button>
      ))}
    </div>
  )
}
