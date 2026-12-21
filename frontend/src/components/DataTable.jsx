import { SkeletonRows } from './Skeleton'

// columns: [{ key, header, render?(row), align?: 'right', className? }]
export function DataTable({ columns, rows, rowKey, loading = false, empty, caption }) {
  if (!loading && rows.length === 0) return empty

  return (
    // relative: keeps sr-only (absolutely positioned) header text inside the scroll box,
    // otherwise it widens the whole page on phones.
    <div className="relative overflow-x-auto">
      <table className="w-full text-left text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-sunken text-xs uppercase tracking-wide text-muted">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`px-4 py-2.5 font-semibold ${column.align === 'right' ? 'text-right' : ''}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <SkeletonRows columns={columns.length} />
          ) : (
            rows.map((row) => (
              <tr key={rowKey(row)} className="border-t border-line hover:bg-canvas">
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`px-4 py-3 text-ink ${column.align === 'right' ? 'text-right tabular-nums' : ''} ${column.className ?? ''}`}
                  >
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
