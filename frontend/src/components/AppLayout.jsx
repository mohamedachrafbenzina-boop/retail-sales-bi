import { LogOut, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { navItemsFor, ROLES } from '../config/navigation'
import { ThemeToggle } from './ThemeToggle'

function Brand() {
  return <span className="text-base font-semibold tracking-[-0.02em] text-ink">Retail Sales BI</span>
}

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth()

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center border-b border-line px-4">
        <Brand />
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto py-4">
        <ul>
          {navItemsFor(user.role).map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex h-10 items-center gap-3 border-l-2 px-4 text-sm font-medium -outline-offset-2 ${
                    isActive ? 'border-ink bg-subtle text-ink' : 'border-transparent text-secondary hover:bg-subtle hover:text-ink'
                  }`
                }
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="space-y-3 border-t border-line p-4">
        <div>
          <p className="truncate text-sm font-semibold text-ink">{user.full_name}</p>
          <p className="text-sm text-muted">{ROLES[user.role]}</p>
        </div>
        <ThemeToggle className="flex" />
        <button
          type="button"
          onClick={logout}
          className="flex h-8 w-full items-center gap-3 rounded-md text-sm font-medium text-secondary hover:text-ink"
        >
          <LogOut className="size-4" aria-hidden="true" />
          Log out
        </button>
      </div>
    </div>
  )
}

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setMenuOpen(false)
  }

  return (
    <div className="min-h-screen md:pl-56">
      {/* Desktop rail */}
      <aside className="fixed inset-y-0 left-0 hidden w-56 border-r border-line bg-surface md:block">
        <SidebarContent />
      </aside>

      {/* Phone top bar + drawer */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface pr-2 pl-4 md:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="rounded-md p-3 text-secondary hover:bg-subtle hover:text-ink"
          aria-label="Open menu"
          aria-expanded={menuOpen}
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </div>
      {menuOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          onKeyDown={(event) => event.key === 'Escape' && setMenuOpen(false)}
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          />
          <aside className="absolute inset-y-0 left-0 w-64 border-r border-line bg-surface">
            <button
              type="button"
              autoFocus
              onClick={() => setMenuOpen(false)}
              className="absolute top-2 right-2 rounded-md p-3 text-secondary hover:bg-subtle hover:text-ink"
              aria-label="Close menu"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  )
}
