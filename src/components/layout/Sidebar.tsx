import {
  Activity,
  ClipboardCheck,
  ClipboardList,
  FileBarChart,
  LayoutDashboard,
  MapPinned,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../features/authentication/useAuth'
import { Building2, Users, ScrollText } from 'lucide-react'

interface SidebarProps {
  mobileOpen: boolean
  onNavigate: () => void
}

const organizationNavigation = [
  { label: 'Overview', path: '/app', icon: LayoutDashboard, end: true },
  { label: 'Forums', path: '/app/forums', icon: MapPinned },
  { label: 'Assignments', path: '/app/assignments', icon: ClipboardList },
  { label: 'Observations', path: '/app/observations', icon: ClipboardCheck },
  { label: 'Reviews', path: '/app/reviews', icon: ShieldCheck },
  { label: 'Reports', path: '/app/reports', icon: FileBarChart },
]

const platformNavigation = [
  { label: 'Platform overview', path: '/app', icon: LayoutDashboard, end: true },
  { label: 'Organisations', path: '/app/organizations', icon: Building2 },
  { label: 'Users & access', path: '/app/users', icon: ClipboardList },
  { label: 'Audit trail', path: '/app/audit', icon: ScrollText },
]

export function Sidebar({ mobileOpen, onNavigate }: SidebarProps) {
  const { status } = useAuth()
  const navigation = status === 'platform_admin' ? platformNavigation : organizationNavigation

  return (
    <aside className={`sidebar${mobileOpen ? ' sidebar-open' : ''}`}>
      <div className="sidebar-mobile-header">
        <strong>WORKSPACE MENU</strong>
        <button
          type="button"
          className="sidebar-close"
          aria-label="Close navigation"
          onClick={onNavigate}
        >
          <X size={20} />
        </button>
      </div>

      <div className="sidebar-brand">
        <div className="brand-symbol"><Activity size={22} /></div>
        <div>
          <strong>CIVIC OBSERVE</strong>
          <span>{status === 'platform_admin' ? 'PLATFORM OPERATIONS' : 'FIELD INTELLIGENCE'}</span>
        </div>
      </div>

      <div className="nav-caption">{status === 'platform_admin' ? 'PLATFORM CONTROL' : 'WORKSPACE'}</div>

      <nav className="side-nav" id="primary-navigation">
        {navigation.map(({ label, path, icon: Icon, end }) => (
          <NavLink
            key={path}
            to={path}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              isActive ? 'nav-link active' : 'nav-link'
            }
          >
            <Icon size={18} strokeWidth={1.8} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <NavLink
          to="/app/settings"
          onClick={onNavigate}
          className={({ isActive }) =>
            isActive ? 'nav-link active' : 'nav-link'
          }
        >
          <Settings size={18} />
          <span>Settings</span>
        </NavLink>

        <div className="sidebar-version">
          <span className="status-dot" />
          Secure workspace
          <small>Initial release</small>
        </div>
      </div>
    </aside>
  )
}
