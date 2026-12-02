import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Filter,
  Plus,
  RefreshCw,
  X,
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
  const [registrationOpen, setRegistrationOpen] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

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
        <div className="registry-heading-actions">
        <button type="button" className="registry-primary-button" onClick={() => setRegistrationOpen(true)}>
          <Plus size={16} /> Register organisation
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

      {successMessage && <div className="registry-success" role="status"><ShieldCheck size={17} /> {successMessage}<button type="button" aria-label="Dismiss message" onClick={() => setSuccessMessage(null)}><X size={16} /></button></div>}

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

      {registrationOpen && <OrganizationRegistrationDialog onClose={() => setRegistrationOpen(false)} onCreated={(organizationId) => { setRegistrationOpen(false); setCursorStack([]); setSuccessMessage(`Organisation ${organizationId} was registered successfully.`); setRefreshKey((value) => value + 1) }} />}

      <footer className="dashboard-footer">
        CIVIC OBSERVE · Organisation records are retrieved from the secured platform directory.
      </footer>
    </div>
  )
}


interface RegistrationFormState {
  name: string
  shortName: string
  code: string
  type: string
  email: string
  administratorEmail: string
  phone: string
  website: string
  address: string
  licenseType: string
  licenseReference: string
  startsOn: string
  endsOn: string
  maximumUsers: string
  supportLevel: string
}

function initialRegistrationState(): RegistrationFormState {
  const today = new Date()
  const end = new Date(today)
  end.setFullYear(end.getFullYear() + 1)
  const dateValue = (date: Date) => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    return local.toISOString().slice(0, 10)
  }

  return {
    name: '', shortName: '', code: '', type: 'civil_society',
    email: '', administratorEmail: '', phone: '', website: '', address: '',
    licenseType: 'institutional', licenseReference: '',
    startsOn: dateValue(today), endsOn: dateValue(end),
    maximumUsers: '25', supportLevel: 'standard',
  }
}

function OrganizationRegistrationDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (organizationId: string) => void
}) {
  const [form, setForm] = useState<RegistrationFormState>(initialRegistrationState)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function update<K extends keyof RegistrationFormState>(key: K, value: RegistrationFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!functions) {
      setError('The platform registration service is not configured.')
      return
    }
    if (form.endsOn < form.startsOn) {
      setError('The licence end date must be on or after its start date.')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const register = httpsCallable<
        {
          organization: {
            name: string; shortName: string; code: string; type: string
            countryCode: string; email: string; administratorEmail: string
            phone?: string; website?: string; address?: string
          }
          license: {
            type: string; reference?: string; startsOn: string; endsOn: string
            maximumUsers: number | null; supportLevel: string; notes?: string
          }
        },
        { success: boolean; organizationId: string }
      >(functions, 'createOrganization')

      const result = await register({
        organization: {
          name: form.name.trim(),
          shortName: form.shortName.trim(),
          code: form.code.trim().toUpperCase(),
          type: form.type,
          countryCode: 'KE',
          email: form.email.trim(),
          administratorEmail: form.administratorEmail.trim(),
          phone: form.phone.trim() || undefined,
          website: form.website.trim() || undefined,
          address: form.address.trim() || undefined,
        },
        license: {
          type: form.licenseType,
          reference: form.licenseReference.trim() || undefined,
          startsOn: form.startsOn,
          endsOn: form.endsOn,
          maximumUsers: form.maximumUsers ? Number(form.maximumUsers) : null,
          supportLevel: form.supportLevel,
        },
      })
      onCreated(result.data.organizationId)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Organisation registration failed.'
      setError(message.replace('FirebaseError: ', ''))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="registry-dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !submitting) onClose()
    }}>
      <section className="registry-dialog" role="dialog" aria-modal="true" aria-labelledby="registration-title">
        <header className="registry-dialog-header">
          <div>
            <span className="eyebrow">PLATFORM ADMINISTRATION</span>
            <h2 id="registration-title">Register an organisation</h2>
            <p>Create the institution record and its initial licence.</p>
          </div>
          <button type="button" className="registry-dialog-close" aria-label="Close registration" onClick={onClose} disabled={submitting}><X size={19} /></button>
        </header>

        {error && <div className="registry-error registry-form-error" role="alert"><CircleAlert size={18} /><div><strong>Registration could not be completed</strong><p>{error}</p></div></div>}

        <form onSubmit={(event) => void submit(event)} className="registry-form">
          <div className="registry-form-section">
            <h3>Institution details</h3>
            <div className="registry-form-grid">
              <label className="registry-field registry-field-wide">Organisation name<input required maxLength={200} value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="Full registered institution name" /></label>
              <label className="registry-field">Short name<input required maxLength={80} value={form.shortName} onChange={(e) => update('shortName', e.target.value)} placeholder="Display name" /></label>
              <label className="registry-field">Organisation code<input required minLength={2} maxLength={12} pattern="[A-Za-z0-9]+" value={form.code} onChange={(e) => update('code', e.target.value.toUpperCase())} placeholder="e.g. IPFKE" /></label>
              <label className="registry-field">Institution type<select value={form.type} onChange={(e) => update('type', e.target.value)}><option value="civil_society">Civil society</option><option value="government_national">National government</option><option value="government_county">County government</option><option value="research_institution">Research institution</option><option value="development_partner">Development partner</option><option value="other">Other</option></select></label>
              <label className="registry-field">Contact email<input type="email" required value={form.email} onChange={(e) => update('email', e.target.value)} placeholder="institution@example.org" /></label>
              <label className="registry-field">Initial administrator email<input type="email" required value={form.administratorEmail} onChange={(e) => update('administratorEmail', e.target.value)} placeholder="Must already have a sign-in account" /></label>
              <label className="registry-field">Phone number<input type="tel" value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="+254…" /></label>
              <label className="registry-field">Website<input type="url" value={form.website} onChange={(e) => update('website', e.target.value)} placeholder="https://" /></label>
              <label className="registry-field registry-field-wide">Postal / physical address<input value={form.address} onChange={(e) => update('address', e.target.value)} placeholder="Institution address" /></label>
            </div>
          </div>

          <div className="registry-form-section">
            <h3>Initial institutional licence</h3>
            <div className="registry-form-grid">
              <label className="registry-field">Licence type<select value={form.licenseType} onChange={(e) => update('licenseType', e.target.value)}><option value="institutional">Institutional</option><option value="government">Government</option><option value="pilot">Pilot</option></select></label>
              <label className="registry-field">Licence reference<input value={form.licenseReference} onChange={(e) => update('licenseReference', e.target.value)} placeholder="Optional reference" /></label>
              <label className="registry-field">Start date<input type="date" required value={form.startsOn} onChange={(e) => update('startsOn', e.target.value)} /></label>
              <label className="registry-field">End date<input type="date" min={form.startsOn} required value={form.endsOn} onChange={(e) => update('endsOn', e.target.value)} /></label>
              <label className="registry-field">Maximum users<input type="number" min="1" step="1" value={form.maximumUsers} onChange={(e) => update('maximumUsers', e.target.value)} /></label>
              <label className="registry-field">Support level<select value={form.supportLevel} onChange={(e) => update('supportLevel', e.target.value)}><option value="standard">Standard</option><option value="priority">Priority</option><option value="dedicated">Dedicated</option></select></label>
            </div>
          </div>

          <p className="registry-form-note">The initial administrator must already have a Firebase account. Registration, licence creation and the audit record are committed by the trusted backend as one transaction.</p>
          <footer className="registry-form-actions">
            <button type="button" className="registry-secondary-button" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="submit" className="registry-primary-button" disabled={submitting}>
              {submitting ? <><RefreshCw size={15} className="refresh-spinning" /> Registering…</> : <><Plus size={16} /> Register organisation</>}
            </button>
          </footer>
        </form>
      </section>
    </div>
  )
}
