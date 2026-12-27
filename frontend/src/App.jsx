import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { useAuth } from './auth/AuthContext'
import { RequireRole } from './auth/RequireRole'
import { AppLayout } from './components/AppLayout'
import { Skeleton } from './components/Skeleton'
import { HOME_BY_ROLE } from './config/navigation'
import AdminPage from './pages/AdminPage'
import AnalystPage from './pages/AnalystPage'
import AuditPage from './pages/AuditPage'
import CatalogPage from './pages/CatalogPage'
import KpiPage from './pages/KpiPage'
import LoginPage from './pages/LoginPage'
import PublishedPage from './pages/PublishedPage'
import SourcesPage from './pages/SourcesPage'

// Loaded when first opened: the chart library is the biggest part of the app.
const DashboardPage = lazy(() => import('./pages/DashboardPage'))

function HomeRedirect() {
  const { user, status } = useAuth()
  if (status === 'checking') return null
  return <Navigate to={user ? HOME_BY_ROLE[user.role] : '/login'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireRole>
            <AppLayout />
          </RequireRole>
        }
      >
        <Route path="/admin" element={<RequireRole roles={['admin']}><AdminPage /></RequireRole>} />
        <Route path="/audit" element={<RequireRole roles={['admin']}><AuditPage /></RequireRole>} />
        <Route path="/sources" element={<RequireRole roles={['admin']}><SourcesPage /></RequireRole>} />
        <Route path="/analyst" element={<RequireRole roles={['analyst']}><AnalystPage /></RequireRole>} />
        <Route path="/catalog" element={<RequireRole roles={['analyst']}><CatalogPage /></RequireRole>} />
        <Route path="/kpis" element={<RequireRole roles={['analyst', 'manager']}><KpiPage /></RequireRole>} />
        <Route path="/published" element={<RequireRole roles={['analyst', 'manager']}><PublishedPage /></RequireRole>} />
        <Route path="/dashboard" element={<RequireRole roles={['analyst', 'manager']}><Suspense fallback={<Skeleton className="h-96" />}><DashboardPage /></Suspense></RequireRole>} />
      </Route>
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  )
}
