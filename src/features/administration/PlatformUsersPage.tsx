import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { httpsCallable } from 'firebase/functions'
import { functions } from '../../lib/firebase/client'

interface UserMembership {
  organizationDocId: string
  organizationId: string
  organizationName: string
  role: string
  status: string
}

interface PlatformUser {
  uid: string
  displayName: string
  email: string
  memberships: UserMembership[]
  createdAt: string | null
  updatedAt: string | null
}

interface UserDirectoryResponse {
  users: PlatformUser[]
  nextCursor: string | null
  generatedAt: string
}

const dateFormatter = new Intl.DateTimeFormat('en-KE', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function formatRole(value: string) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function PlatformUsersPage() {
  const [users, setUsers] = useState<PlatformUser[]>([])
  const [cursorStack, setCursorStack] = useState<string[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [generatedAt, setGeneratedAt] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const cursor = cursorStack[cursorStack.length - 1] ?? null

  const loadPage = useCallback(async () => {
    if (!functions) {
      setUsers([])
      setError(true)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(false)
    try {
      const listUsers = httpsCallable<
        { pageSize: number; cursor: string | null },
        UserDirectoryResponse
      >(functions, 'listPlatformUsers')
      const result = await listUsers({ pageSize: 50, cursor })
      setUsers(result.data.users)
      setNextCursor(result.data.nextCursor)
      setGeneratedAt(result.data.generatedAt)
    } catch {
      setUsers([])
      setNextCursor(null)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [cursor])

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadPage() }, 0)
    return () => window.clearTimeout(timer)
  }, [loadPage, refreshKey])

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return users
    return users.filter((user) => [
      user.displayName,
      user.email,
      user.uid,
      ...user.memberships.flatMap((membership) => [
        membership.organizationName,
        membership.organizationId,
        membership.role,
        membership.status,
      ]),
    ].some((value) => value.toLowerCase().includes(term)))
  }, [users, search])

  const membershipCount = users.reduce(
    (total, user) => total + user.memberships.filter((membership) => membership.status === 'active').length,
    0,
  )

  return (
    <div className="dashboard registry-page platform-users-page">
      <section className="registry-heading">
        <div>
          <span className="eyebrow">PLATFORM CONTROL · IDENTITY GOVERNANCE</span>
          <h1>Users &amp; access</h1>
          <p>Review provisioned user profiles and their institutional access assignments.</p>
        </div>
        <button
          type="button"
          className="platform-refresh-button"
          onClick={() => setRefreshKey((value) => value + 1)}
          disabled={loading}
        >
          <RefreshCw size={15} className={loading ? 'refresh-spinning' : ''} />
          Refresh directory
        </button>
      </section>

      <section className="registry-summary-grid" aria-label="User directory summary">
        <article className="registry-summary-card">
          <span>Profiles on this page</span>
          <strong>{loading ? '—' : users.length}</strong>
          <small>Provisioned user records</small>
          <Users size={19} />
        </article>
        <article className="registry-summary-card">
          <span>Active memberships</span>
          <strong>{loading ? '—' : membershipCount}</strong>
          <small>Across loaded user profiles</small>
          <ShieldCheck size={19} />
        </article>
        <article className="registry-summary-card">
          <span>Directory scope</span>
          <strong>50</strong>
          <small>Maximum records per page</small>
          <Users size={19} />
        </article>
      </section>

      <section className="panel registry-table-panel">
        <div className="registry-toolbar">
          <div>
            <h2>Provisioned identities</h2>
            <p>Live profile data · server-authorised Platform Super Admin access</p>
          </div>
          {generatedAt && <span className="registry-updated">Updated {dateFormatter.format(new Date(generatedAt))}</span>}
        </div>

        <div className="registry-filters">
          <label className="registry-search">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, UID or organisation"
              aria-label="Search platform users"
            />
          </label>
        </div>

        {error && (
          <div className="registry-error" role="alert">
            <CircleAlert size={18} />
            <div>
              <strong>User directory unavailable</strong>
              <p>Confirm that listPlatformUsers is deployed and this account has the Platform Super Admin claim. No sample identities are displayed.</p>
              <button type="button" onClick={() => setRefreshKey((value) => value + 1)}>Try again</button>
            </div>
          </div>
        )}

        <div className="registry-table-wrap">
          <table className="registry-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Institutional access</th>
                <th>Profile created</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={3} className="registry-empty">Loading verified user records…</td></tr>}
              {!loading && !error && filteredUsers.map((user) => (
                <tr key={user.uid}>
                  <td>
                    <div className="registry-org-cell">
                      <span className="registry-org-avatar">{(user.displayName || user.email || '?').slice(0, 1).toUpperCase()}</span>
                      <span>
                        <strong>{user.displayName || 'Name not provided'}</strong>
                        <small>{user.email || 'No email recorded'}</small>
                        <small className="platform-user-uid">UID · {user.uid}</small>
                      </span>
                    </div>
                  </td>
                  <td>
                    {user.memberships.length ? (
                      <div className="platform-membership-list">
                        {user.memberships.map((membership, index) => (
                          <div className="platform-membership-item" key={membership.organizationDocId || index}>
                            <strong>{membership.organizationName || membership.organizationId || 'Institution not named'}</strong>
                            <span>{formatRole(membership.role)} · {formatRole(membership.status)}</span>
                          </div>
                        ))}
                      </div>
                    ) : <span className="registry-subcode">No organisation membership</span>}
                  </td>
                  <td className="registry-date">{user.createdAt ? dateFormatter.format(new Date(user.createdAt)) : '—'}</td>
                </tr>
              ))}
              {!loading && !error && filteredUsers.length === 0 && (
                <tr><td colSpan={3} className="registry-empty">
                  {users.length ? 'No users match your search.' : 'No user profiles have been provisioned yet.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="registry-pagination">
          <span>{loading ? 'Loading directory…' : `Showing ${filteredUsers.length} of ${users.length} records on this page`}</span>
          <div>
            <button
              type="button"
              aria-label="Previous page"
              disabled={loading || cursorStack.length === 0}
              onClick={() => setCursorStack((items) => items.slice(0, -1))}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={loading || !nextCursor || users.length === 0}
              onClick={() => setCursorStack((items) => [...items, users[users.length - 1].uid])}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>

      <p className="platform-users-note">
        This first release is a read-only access directory. Membership creation, role changes and account invitations will be enabled only through audited server-side workflows.
      </p>
      <footer className="dashboard-footer">
        CIVIC OBSERVE · User profiles and institutional memberships are retrieved from the secured platform backend.
      </footer>
    </div>
  )
}
