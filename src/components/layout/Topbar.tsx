import { Bell, LogOut, Menu } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../features/authentication/useAuth'

interface TopbarProps {
  onMenuToggle: () => void
}

const pageTitles: Record<string, string> = {
  '/app': 'Overview',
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

export function Topbar({ onMenuToggle }: TopbarProps) {
  const { user, membership, status, signOut } = useAuth()
  const location = useLocation()

  const displayName =
    user?.displayName ||
    user?.email?.split('@')[0] ||
    'Account'

  const pageTitle = pageTitles[location.pathname] ?? 'Workspace'

  return (
    <header className="topbar">
      <button
        type="button"
        className="mobile-menu"
        aria-label="Open navigation"
        aria-controls="primary-navigation"
        aria-expanded="false"
        onClick={onMenuToggle}
      >
        <Menu size={21} />
      </button>

      <div className="breadcrumb">
        <span>Workspace</span>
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
          <div className="avatar">
            {displayName.charAt(0).toUpperCase()}
          </div>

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
