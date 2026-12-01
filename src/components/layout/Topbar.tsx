import { ArrowLeft, Bell, LogOut, Menu } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/authentication/useAuth'

interface TopbarProps {
  mobileOpen: boolean
  onMenuToggle: () => void
}

const pageTitles: Record<string, string> = {
  '/app': 'Platform overview',
  '/app/forums': 'Forums',
  '/app/assignments': 'Assignments',
  '/app/observations': 'Observations',
  '/app/reviews': 'Reviews',
  '/app/reports': 'Reports',
  '/app/settings': 'Settings',
  '/app/organizations': 'Organisation registry',
  '/app/users': 'Users & access',
  '/app/audit': 'Platform audit trail',
}

export function Topbar({ mobileOpen, onMenuToggle }: TopbarProps) {
  const { user, membership, status, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Account'
  const pageTitle = pageTitles[location.pathname] ?? 'Workspace'
  const isNestedPage = location.pathname !== '/app'

  return (
    <header className="topbar">
      <div className="mobile-navigation-controls">
        {isNestedPage && (
          <button
            type="button"
            className="mobile-back"
            aria-label="Back to platform overview"
            title="Back"
            onClick={() => navigate('/app')}
          >
            <ArrowLeft size={20} />
          </button>
        )}
        <button
          type="button"
          className="mobile-menu"
          aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}
          aria-controls="primary-navigation"
          aria-expanded={mobileOpen}
          onClick={onMenuToggle}
        >
          <Menu size={21} />
        </button>
      </div>

      <div className="breadcrumb">
        <span>{status === 'platform_admin' ? 'Platform' : 'Workspace'}</span>
        <span className="breadcrumb-separator">/</span>
        <strong>{pageTitle}</strong>
      </div>

      <div className="topbar-actions">
        <span className="organization-label">
          {status === 'platform_admin' ? 'Platform Operations' : membership?.organizationName ?? 'Organization'}
        </span>

        <button
          type="button"
          className="icon-button"
          aria-label="Notifications"
          title="Notifications"
          disabled
        >
          <Bell size={19} />
        </button>

        <div className="account-menu">
          <div className="avatar">{displayName.charAt(0).toUpperCase()}</div>
          <div className="account-copy">
            <strong>{displayName}</strong>
            <span>
              {status === 'platform_admin' ? 'Platform Super Admin' : membership?.role?.replaceAll('_', ' ') ?? 'Member'}
            </span>
          </div>
          <button
            type="button"
            className="icon-button sign-out-button"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => void signOut()}
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </header>
  )
}
