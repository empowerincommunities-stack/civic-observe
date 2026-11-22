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

interface SidebarProps {
  mobileOpen: boolean
  onNavigate: () => void
}

const navigation = [
  { label: 'Overview', path: '/app', icon: LayoutDashboard, end: true },
  { label: 'Forums', path: '/app/forums', icon: MapPinned },
  { label: 'Assignments', path: '/app/assignments', icon: ClipboardList },
  { label: 'Observations', path: '/app/observations', icon: ClipboardCheck },
  { label: 'Reviews', path: '/app/reviews', icon: ShieldCheck },
  { label: 'Reports', path: '/app/reports', icon: FileBarChart },
]

export function Sidebar({ mobileOpen, onNavigate }: SidebarProps) {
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
          <span>FIELD INTELLIGENCE</span>
        </div>
      </div>

      <div className="nav-caption">WORKSPACE</div>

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
