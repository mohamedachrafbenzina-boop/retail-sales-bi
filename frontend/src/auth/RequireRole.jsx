import { Navigate, useLocation } from 'react-router'
import { Skeleton } from '../components/Skeleton'
import { HOME_BY_ROLE } from '../config/navigation'
import { useAuth } from './AuthContext'

// Shows `children` only to logged-in users with one of `roles` (all roles if omitted).
export function RequireRole({ roles, children }) {
  const { user, status } = useAuth()
  const location = useLocation()

  if (status === 'checking') {
    return (
      <div className="grid min-h-screen place-items-center" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-8 w-48" />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) return <Navigate to={HOME_BY_ROLE[user.role]} replace />
  return children
}
