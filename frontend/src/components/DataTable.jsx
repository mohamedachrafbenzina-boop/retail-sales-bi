import { SkeletonRows } from './Skeleton'

// columns: [{ key, header, render?(row), align?: 'right', className? }]
export function DataTable({ columns, rows, rowKey, loading = false, empty, caption, isSelected = () => false }) {
  if (!loading && rows.length === 0) return empty

  return (
    // relative: keeps sr-only (absolutely positioned) header text inside the scroll box,
    // otherwise it widens the whole page on phones.
    <div className="relative overflow-x-auto">
      <table className="w-full text-left text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="label-micro">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`px-3 py-2 first:pl-4 last:pr-4 font-medium whitespace-nowrap ${column.align === 'right' ? 'text-right' : ''}`}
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
              <tr key={rowKey(row)} className={`border-t border-line hover:bg-subtle ${isSelected(row) ? 'bg-subtle' : ''}`}>
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`px-3 py-2 first:pl-4 last:pr-4 text-ink ${column.align === 'right' ? 'num text-right whitespace-nowrap' : ''} ${column.className ?? ''}`}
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
