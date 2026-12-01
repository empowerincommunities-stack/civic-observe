import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Filter,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react'
import { httpsCallable } from 'firebase/functions'
import { functions } from '../../lib/firebase/client'

interface OrganizationSummary {
  documentId: string
  organizationId: string
  name: string
  shortName: string
  code: string
  type: string
  email: string
  status: string
  createdAt: string | null
  updatedAt: string | null
}

interface OrganizationPageResponse {
  organizations: OrganizationSummary[]
  nextCursor: string | null
  generatedAt: string
}

const statusOptions = ['all', 'active', 'pending', 'suspended', 'archived'] as const
const dateFormatter = new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium' })

function formatLabel(value: string) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function statusTone(status: string) {
  if (status === 'active') return 'active'
  if (status === 'suspended' || status === 'archived') return 'inactive'
  return 'pending'
}

export function OrganizationRegistryPage() {
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([])
  const [cursorStack, setCursorStack] = useState<string[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<(typeof statusOptions)[number]>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [generatedAt, setGeneratedAt] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const cursor = cursorStack[cursorStack.length - 1] ?? null

  const loadPage = useCallback(async () => {
    if (!functions) {
      setError(true)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(false)
    try {
      const listOrganizations = httpsCallable<
        { pageSize: number; cursor: string | null },
        OrganizationPageResponse
      >(functions, 'listPlatformOrganizations')
      const result = await listOrganizations({ pageSize: 50, cursor })
      setOrganizations(result.data.organizations)
      setNextCursor(result.data.nextCursor)
      setGeneratedAt(result.data.generatedAt)
    } catch {
      setOrganizations([])
      setNextCursor(null)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [cursor])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadPage()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadPage, refreshKey])

  const filteredOrganizations = useMemo(() => {
    const term = search.trim().toLowerCase()
    return organizations.filter((organization) => {
      const matchesStatus = statusFilter === 'all' || organization.status === statusFilter
      const matchesSearch = !term || [
        organization.name,
        organization.shortName,
        organization.organizationId,
        organization.code,
        organization.email,
      ].some((value) => value.toLowerCase().includes(term))
      return matchesStatus && matchesSearch
    })
  }, [organizations, search, statusFilter])

  const counts = useMemo(() => ({
    total: organizations.length,
    active: organizations.filter((item) => item.status === 'active').length,
    pending: organizations.filter((item) => item.status === 'pending').length,
  }), [organizations])

  return (
    <div className="dashboard registry-page">
      <section className="registry-heading">
        <div>
          <span className="eyebrow">PLATFORM CONTROL · INSTITUTIONS</span>
          <h1>Organisation registry</h1>
          <p>Review participating institutions, their registration status and platform identifiers.</p>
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

      <section className="registry-summary-grid" aria-label="Organisation directory summary">
        <article className="registry-summary-card">
          <span>Loaded organisations</span>
          <strong>{loading ? '—' : counts.total}</strong>
          <small>Current directory page</small>
          <Building2 size={19} />
        </article>
        <article className="registry-summary-card">
          <span>Active on this page</span>
          <strong>{loading ? '—' : counts.active}</strong>
          <small>Records marked active</small>
          <ShieldCheck size={19} />
        </article>
        <article className="registry-summary-card">
          <span>Pending on this page</span>
          <strong>{loading ? '—' : counts.pending}</strong>
          <small>Awaiting activation</small>
          <Clock3 size={19} />
        </article>
      </section>

      <section className="panel registry-table-panel">
        <div className="registry-toolbar">
          <div>
            <h2>All organisations</h2>
            <p>Secure directory · server-authorised platform access</p>
          </div>
          <div className="registry-toolbar-meta">
            <span className="registry-secure-label"><ShieldCheck size={14} /> Protected</span>
            {generatedAt && <span className="registry-updated">Updated {dateFormatter.format(new Date(generatedAt))}</span>}
          </div>
        </div>

        <div className="registry-filters">
          <label className="registry-search">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, code, ID or email"
              aria-label="Search organisations"
            />
          </label>
          <label className="registry-status-filter">
            <Filter size={15} />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as (typeof statusOptions)[number])}
              aria-label="Filter by organisation status"
            >
              {statusOptions.map((status) => (
                <option value={status} key={status}>{status === 'all' ? 'All statuses' : formatLabel(status)}</option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>
        </div>

        {error && (
          <div className="registry-error" role="alert">
            <CircleAlert size={18} />
            <div>
              <strong>Organisation directory unavailable</strong>
              <p>Check that the secured listPlatformOrganizations backend function is deployed and that this account has the Platform Super Admin claim.</p>
              <button type="button" onClick={() => setRefreshKey((value) => value + 1)}>Try again</button>
            </div>
          </div>
        )}

        <div className="registry-table-wrap">
          <table className="registry-table">
            <thead>
              <tr>
                <th>Organisation</th>
                <th>Reference</th>
                <th>Institution type</th>
                <th>Status</th>
                <th>Registered</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={5} className="registry-empty">Loading verified organisation records…</td></tr>
              )}
              {!loading && !error && filteredOrganizations.map((organization) => (
                <tr key={organization.documentId}>
                  <td>
                    <div className="registry-org-cell">
                      <span className="registry-org-avatar">{(organization.shortName || organization.name || '?').slice(0, 1).toUpperCase()}</span>
                      <span>
                        <strong>{organization.name || 'Unnamed organisation'}</strong>
                        <small>{organization.email || 'No contact email recorded'}</small>
                      </span>
                    </div>
                  </td>
                  <td>
                    <strong className="registry-code">{organization.organizationId || organization.code || 'Pending ID'}</strong>
                    <small className="registry-subcode">{organization.code}</small>
                  </td>
                  <td><span className="registry-type">{formatLabel(organization.type)}</span></td>
                  <td><span className={`registry-status ${statusTone(organization.status)}`}>{formatLabel(organization.status)}</span></td>
                  <td className="registry-date">{organization.createdAt ? dateFormatter.format(new Date(organization.createdAt)) : '—'}</td>
                </tr>
              ))}
              {!loading && !error && filteredOrganizations.length === 0 && (
                <tr>
                  <td colSpan={5} className="registry-empty">
                    {organizations.length === 0 ? 'No organisations have been registered yet.' : 'No organisations match your search and filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="registry-pagination">
          <span>{loading ? 'Loading directory…' : `Showing ${filteredOrganizations.length} of ${organizations.length} records on this page`}</span>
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
              disabled={loading || !nextCursor}
              onClick={() => setCursorStack((items) => [...items, organizations[organizations.length - 1].documentId])}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>

      <footer className="dashboard-footer">
        CIVIC OBSERVE · Organisation records are retrieved from the secured platform directory.
      </footer>
    </div>
  )
}
