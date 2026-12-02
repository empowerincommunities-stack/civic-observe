import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

export function AppLayout() {
  const location = useLocation()
  const [openedOnPath, setOpenedOnPath] = useState<string | null>(null)
  const mobileOpen = openedOnPath === location.pathname

  const closeNavigation = () => setOpenedOnPath(null)

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenedOnPath(null)
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [])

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

      <Sidebar mobileOpen={mobileOpen} onNavigate={closeNavigation} />

      <div className="app-main">
        <Topbar
          mobileOpen={mobileOpen}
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
