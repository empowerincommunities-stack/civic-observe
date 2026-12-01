import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  RefreshCw,
  Search,
  Plus,
  X,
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
  const [assignmentOpen, setAssignmentOpen] = useState(false)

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
        <div className="registry-heading-actions">
        <button type="button" className="registry-primary-button" onClick={() => setAssignmentOpen(true)}>
          <Plus size={16} /> Assign organisation access
        </button>
        <button
          type="button"
          className="platform-refresh-button"
          onClick={() => setRefreshKey((value) => value + 1)}
          disabled={loading}
        >
          <RefreshCw size={15} className={loading ? 'refresh-spinning' : ''} />
          Refresh directory
        </button>
        </div>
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
        Access assignments are limited to existing Firebase accounts with verified email addresses. Every assignment is checked against the organisation licence and user limit, then recorded in both organisation and platform audit trails.
      </p>
      {assignmentOpen && <MembershipAssignmentDialog onClose={() => setAssignmentOpen(false)} onAssigned={() => { setAssignmentOpen(false); setCursorStack([]); setRefreshKey((value) => value + 1) }} />}
      <footer className="dashboard-footer">
        CIVIC OBSERVE · User profiles and institutional memberships are retrieved from the secured platform backend.
      </footer>
    </div>
  )
}


interface OrganizationOption {
  documentId: string
  organizationId: string
  name: string
  shortName: string
  status: string
}
interface OrganizationDirectoryResponse {
  organizations: OrganizationOption[]
}
type OrganizationRole =
  | 'organization_admin'
  | 'field_coordinator'
  | 'lead_observer'
  | 'field_observer'
  | 'reporting_analyst'
  | 'read_only_reviewer'

function MembershipAssignmentDialog({
  onClose,
  onAssigned,
}: {
  onClose: () => void
  onAssigned: () => void
}) {
  const [organizations, setOrganizations] = useState<OrganizationOption[]>([])
  const [organizationDocId, setOrganizationDocId] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<OrganizationRole>('organization_admin')
  const [loadingOrganizations, setLoadingOrganizations] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function loadOrganizations() {
      if (!functions) {
        if (active) {
          setError('The platform backend is not configured.')
          setLoadingOrganizations(false)
        }
        return
      }
      try {
        const list = httpsCallable<{ pageSize: number; cursor: string | null }, OrganizationDirectoryResponse>(
          functions, 'listPlatformOrganizations',
        )
        const result = await list({ pageSize: 100, cursor: null })
        if (!active) return
        const activeOrganizations = result.data.organizations.filter((item) => item.status === 'active')
        setOrganizations(activeOrganizations)
        setOrganizationDocId(activeOrganizations[0]?.documentId ?? '')
      } catch {
        if (active) setError('Could not load the organisation registry. Verify the platform backend is available.')
      } finally {
        if (active) setLoadingOrganizations(false)
      }
    }
    void loadOrganizations()
    return () => { active = false }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!functions || !organizationDocId) {
      setError('Select an active organisation before continuing.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const assign = httpsCallable<
        { organizationDocId: string; email: string; role: OrganizationRole },
        { success: boolean; email: string; role: string }
      >(functions, 'assignOrganizationMembership')
      await assign({ organizationDocId, email: email.trim(), role })
      onAssigned()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Access assignment failed.'
      setError(message.replace('FirebaseError: ', ''))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="registry-dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !submitting) onClose()
    }}>
      <section className="registry-dialog" role="dialog" aria-modal="true" aria-labelledby="membership-title">
        <header className="registry-dialog-header">
          <div>
            <span className="eyebrow">PLATFORM ADMINISTRATION</span>
            <h2 id="membership-title">Assign organisation access</h2>
            <p>Provision an existing verified account in one licensed organisation.</p>
          </div>
          <button type="button" className="registry-dialog-close" aria-label="Close assignment" onClick={onClose} disabled={submitting}><X size={19} /></button>
        </header>
        {error && <div className="registry-error registry-form-error" role="alert"><CircleAlert size={18} /><div><strong>Assignment could not be completed</strong><p>{error}</p></div></div>}
        <form onSubmit={(event) => void submit(event)} className="registry-form">
          <div className="registry-form-section">
            <h3>Membership details</h3>
            <div className="registry-form-grid">
              <label className="registry-field registry-field-wide">Active organisation
                <select required value={organizationDocId} disabled={loadingOrganizations || organizations.length === 0} onChange={(event) => setOrganizationDocId(event.target.value)}>
                  <option value="">{loadingOrganizations ? 'Loading organisations…' : 'Select an active organisation'}</option>
                  {organizations.map((item) => <option key={item.documentId} value={item.documentId}>{item.name} ({item.organizationId})</option>)}
                </select>
              </label>
              <label className="registry-field registry-field-wide">Existing Firebase account email
                <input type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="person@example.org" />
              </label>
              <label className="registry-field registry-field-wide">Organisation role
                <select value={role} onChange={(event) => setRole(event.target.value as OrganizationRole)}>
                  <option value="organization_admin">Organisation administrator</option>
                  <option value="field_coordinator">Field coordinator</option>
                  <option value="lead_observer">Lead observer</option>
                  <option value="field_observer">Field observer</option>
                  <option value="reporting_analyst">Reporting analyst</option>
                  <option value="read_only_reviewer">Read-only reviewer</option>
                </select>
              </label>
            </div>
          </div>
          <p className="registry-form-note">The account must already exist in Firebase Authentication, be enabled and have a verified email. This action does not create an account or send an invitation. The backend rechecks the organisation's active licence and user limit and writes audit records atomically.</p>
          <footer className="registry-form-actions">
            <button type="button" className="registry-secondary-button" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="submit" className="registry-primary-button" disabled={submitting || loadingOrganizations || organizations.length === 0}>
              {submitting ? <><RefreshCw size={15} className="refresh-spinning" /> Assigning…</> : <><ShieldCheck size={16} /> Assign access</>}
            </button>
          </footer>
        </form>
      </section>
    </div>
  )
}
