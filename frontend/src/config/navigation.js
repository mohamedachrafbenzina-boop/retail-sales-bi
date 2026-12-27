import { FolderInput, LayoutDashboard, ScrollText, Share2, Sigma, Store, UploadCloud, Users } from 'lucide-react'

// Who can open what. Mirrors the role checks in backend/routers: the backend
// still refuses requests from the wrong role, this only decides what to show.
export const ROLES = {
  admin: 'Admin',
  analyst: 'Data Analyst',
  manager: 'Sales Manager',
}

export const NAV_ITEMS = [
  { to: '/admin', label: 'Users & loads', icon: Users, roles: ['admin'] },
  { to: '/sources', label: 'Data sources', icon: FolderInput, roles: ['admin'] },
  { to: '/audit', label: 'Audit log', icon: ScrollText, roles: ['admin'] },
  { to: '/analyst', label: 'Import & errors', icon: UploadCloud, roles: ['analyst'] },
  { to: '/catalog', label: 'Stores & products', icon: Store, roles: ['analyst'] },
  { to: '/dashboard', label: 'Executive dashboard', icon: LayoutDashboard, roles: ['analyst', 'manager'] },
  { to: '/published', label: 'Published dashboards', icon: Share2, roles: ['analyst', 'manager'] },
  { to: '/kpis', label: 'KPI definitions', icon: Sigma, roles: ['analyst', 'manager'] },
]

export const HOME_BY_ROLE = {
  admin: '/admin',
  analyst: '/analyst',
  manager: '/dashboard',
}

export const navItemsFor = (role) => NAV_ITEMS.filter((item) => item.roles.includes(role))
