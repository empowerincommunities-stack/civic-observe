import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

export function AppLayout() {
  const location = useLocation()
  const [openedOnPath, setOpenedOnPath] = useState<string | null>(null)

  // Navigation closes automatically when the route changes.
  const mobileOpen = openedOnPath === location.pathname

  const closeNavigation = () => setOpenedOnPath(null)

  return (
    <div className="app-shell">
      {mobileOpen && (
        <button
          type="button"
          className="mobile-nav-backdrop"
          aria-label="Close navigation"
          onClick={closeNavigation}
        />
      )}

      <Sidebar
        mobileOpen={mobileOpen}
        onNavigate={closeNavigation}
      />

      <div className="app-main">
        <Topbar
          onMenuToggle={() =>
            setOpenedOnPath((current) =>
              current === location.pathname ? null : location.pathname
            )
          }
        />

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
