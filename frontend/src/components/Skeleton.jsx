// Grey placeholder shapes shown while data loads, so the layout doesn't jump.
export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-sm bg-subtle ${className}`} aria-hidden="true" />
}

export function SkeletonRows({ rows = 4, columns = 4 }) {
  return Array.from({ length: rows }, (_, row) => (
    <tr key={row} className="border-t border-line">
      {Array.from({ length: columns }, (_, column) => (
        <td key={column} className="px-4 py-2">
          <Skeleton className="h-5 w-full max-w-36" />
        </td>
      ))}
    </tr>
  ))
}
