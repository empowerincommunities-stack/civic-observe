import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './useAuth'
import { AccessPendingPage } from './SignInPage'

export function ProtectedRoute() {
  const { status } = useAuth()

  if (status === 'loading') {
    return (
      <main className="loading-page">
        <div className="loading-mark" />
        <p>Verifying secure access...</p>
      </main>
    )
  }

  if (status === 'unconfigured' || status === 'signed_out') {
    return <Navigate to="/sign-in" replace />
  }

  if (status !== 'ready' && status !== 'platform_admin') {
    return <AccessPendingPage />
  }

  return <Outlet />
}
