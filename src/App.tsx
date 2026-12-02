import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { AuthProvider } from './features/authentication/AuthProvider'
import { ProtectedRoute } from './features/authentication/ProtectedRoute'
import { PlatformAdminRoute } from './features/authentication/PlatformAdminRoute'
import { SignInPage } from './features/authentication/SignInPage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { OrganizationRegistryPage } from './features/administration/OrganizationRegistryPage'
import { PlatformUsersPage } from './features/administration/PlatformUsersPage'
import { PlatformAuditPage } from './features/administration/PlatformAuditPage'
import { ForumRegistryPage } from './features/forums/ForumRegistryPage'
import './App.css'

function PlaceholderPage({ title }: { title: string }) {
  return (
    <section className="placeholder-page">
      <span className="eyebrow">WORKSPACE MODULE</span>
      <h1>{title}</h1>
      <p>This module will be implemented against the approved data model and access permissions.</p>
    </section>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/app" element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="forums" element={<ForumRegistryPage />} />
            <Route path="assignments" element={<PlaceholderPage title="Assignments" />} />
            <Route path="observations" element={<PlaceholderPage title="Observations" />} />
            <Route path="reviews" element={<PlaceholderPage title="Reviews" />} />
            <Route path="reports" element={<PlaceholderPage title="Reports" />} />
            <Route path="settings" element={<PlaceholderPage title="Settings" />} />
            <Route element={<PlatformAdminRoute />}>
              <Route path="organizations" element={<OrganizationRegistryPage />} />
              <Route path="users" element={<PlatformUsersPage />} />
              <Route path="audit" element={<PlatformAuditPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="/" element={<Navigate to="/app" replace />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Routes>
    </AuthProvider>
  )
}
