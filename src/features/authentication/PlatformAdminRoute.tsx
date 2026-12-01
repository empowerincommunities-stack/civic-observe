import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './useAuth'

/** Prevent non-platform members from entering platform-only workspaces. */
export function PlatformAdminRoute() {
  const { status } = useAuth()

  if (status === 'loading') {
    return (
      <main className="loading-page">
        <div className="loading-mark" />
        <p>Verifying platform permissions…</p>
      </main>
    )
  }

  if (status !== 'platform_admin') {
    return <Navigate to="/app" replace />
  }

  return <Outlet />
}
