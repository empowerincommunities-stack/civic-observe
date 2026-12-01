import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarDays, CircleAlert, MapPinned, Plus, RefreshCw, Search } from 'lucide-react'
import { httpsCallable } from 'firebase/functions'
import { functions } from '../../lib/firebase/client'
import { useAuth } from '../authentication/useAuth'

interface ForumRecord {
  documentId: string
  forumId: string
  title: string
  publicBody: string
  county: string
  constituency: string
  ward: string
  venue: string
  eventDate: string
  startTime: string
  endTime: string
  status: string
  createdAt: string | null
}

interface ForumPageResponse {
  forums: ForumRecord[]
  nextCursor: string | null
}

interface ForumForm {
  title: string
  publicBody: string
  department: string
  programmeContext: string
  county: string
  constituency: string
  ward: string
  venue: string
  eventDate: string
  startTime: string
  endTime: string
  status: 'planned' | 'scheduled' | 'completed' | 'cancelled'
}

const emptyForm: ForumForm = {
  title: '', publicBody: '', department: '', programmeContext: '',
  county: '', constituency: '', ward: '', venue: '',
  eventDate: '', startTime: '09:00', endTime: '12:00', status: 'planned',
}

const dateFormatter = new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium' })
const canCreateRoles = new Set(['organization_admin', 'field_coordinator'])

function label(value: string) {
  return value.replaceAll('_', ' ').replace(/\\b\\w/g, (letter) => letter.toUpperCase())
}

export function ForumRegistryPage() {
  const { membership } = useAuth()
  const [forums, setForums] = useState<ForumRecord[]>([])
  const [cursorStack, setCursorStack] = useState<string[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState<ForumForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const organizationDocId = membership?.organizationDocId
  const cursor = cursorStack.at(-1) ?? null
  const canCreate = membership ? canCreateRoles.has(membership.role) : false

  const loadForums = useCallback(async () => {
    if (!functions || !organizationDocId) {
      setForums([])
      setError('An active organisation workspace is required to view forums.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const listForums = httpsCallable<
        { organizationDocId: string; pageSize: number; cursor: string | null },
        ForumPageResponse
      >(functions, 'listOrganizationForums')
      const result = await listForums({ organizationDocId, pageSize: 50, cursor })
      setForums(result.data.forums)
      setNextCursor(result.data.nextCursor)
    } catch (cause) {
      setForums([])
      setNextCursor(null)
      setError(cause instanceof Error ? cause.message : 'The forum directory could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [organizationDocId, cursor])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadForums()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadForums, refreshKey])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return forums.filter((forum) => {
      const matchesStatus = statusFilter === 'all' || forum.status === statusFilter
      const matchesTerm = !term || [
        forum.title, forum.publicBody, forum.county, forum.constituency, forum.ward, forum.venue,
      ].some((value) => value.toLowerCase().includes(term))
      return matchesStatus && matchesTerm
    })
  }, [forums, search, statusFilter])

  function update<K extends keyof ForumForm>(key: K, value: ForumForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submitForum(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!functions || !organizationDocId) return
    setSaving(true)
    setSaveError(null)
    try {
      const createForum = httpsCallable<
        { organizationDocId: string; forum: ForumForm },
        { success: boolean; forumId: string }
      >(functions, 'createOrganizationForum')
      const result = await createForum({ organizationDocId, forum: form })
      setCreateOpen(false)
      setForm(emptyForm)
      setCursorStack([])
      setSuccess('Forum created successfully. Reference: ' + result.data.forumId)
      setRefreshKey((value) => value + 1)
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'The forum could not be created.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="dashboard registry-page forum-page">
      <section className="registry-heading">
        <div>
          <span className="eyebrow">ORGANISATION OPERATIONS · FIELD PLANNING</span>
          <h1>Public forums</h1>
          <p>Register and track public participation sessions for your organisation.</p>
        </div>
        {canCreate && (
          <button type="button" className="registry-primary-button" onClick={() => { setCreateOpen(true); setSaveError(null) }}>
            <Plus size={16} /> Create forum
          </button>
        )}
      </section>

      {success && <div className="registry-success" role="status">{success}<button type="button" onClick={() => setSuccess(null)} aria-label="Dismiss">×</button></div>}

      <section className="registry-toolbar">
        <label className="registry-search">
          <Search size={17} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, public body, county or venue" />
        </label>
        <label className="registry-filter">
          <span>Status</span>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">All statuses</option>
            <option value="planned">Planned</option>
            <option value="scheduled">Scheduled</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
        <button type="button" className="registry-secondary-button" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading}>
          <RefreshCw size={15} /> Refresh
        </button>
      </section>

      {error && <div className="registry-error" role="alert"><CircleAlert size={18} /><div><strong>Forum directory unavailable</strong><p>{error}</p><button type="button" onClick={() => setRefreshKey((value) => value + 1)}>Try again</button></div></div>}

      <section className="registry-table-wrap">
        <table className="registry-table">
          <thead><tr><th>Forum / session</th><th>Location</th><th>Date & time</th><th>Status</th></tr></thead>
          <tbody>
            {loading && <tr><td colSpan={4} className="registry-empty">Loading organisation forum records…</td></tr>}
            {!loading && !error && filtered.map((forum) => (
              <tr key={forum.documentId}>
                <td><div className="forum-title-cell"><strong>{forum.title}</strong><small>{forum.publicBody}{forum.venue ? ' · ' + forum.venue : ''}</small></div></td>
                <td>{[forum.ward, forum.constituency, forum.county].filter(Boolean).join(', ')}</td>
                <td><span className="forum-date"><CalendarDays size={14} />{dateFormatter.format(new Date(forum.eventDate + 'T00:00:00'))}</span><small>{forum.startTime}–{forum.endTime}</small></td>
                <td><span className={'registry-status ' + (forum.status === 'completed' ? 'active' : forum.status === 'cancelled' ? 'inactive' : 'pending')}>{label(forum.status)}</span></td>
              </tr>
            ))}
            {!loading && !error && filtered.length === 0 && <tr><td colSpan={4} className="registry-empty">{forums.length ? 'No forums match your search and filters.' : 'No forums have been registered for this organisation yet.'}</td></tr>}
          </tbody>
        </table>
      </section>

      <div className="registry-pagination">
        <span>{loading ? 'Loading forum directory…' : 'Showing ' + filtered.length + ' of ' + forums.length + ' records on this page'}</span>
        <div>
          <button type="button" aria-label="Previous page" disabled={loading || cursorStack.length === 0} onClick={() => setCursorStack((items) => items.slice(0, -1))}>‹</button>
          <button type="button" aria-label="Next page" disabled={loading || !nextCursor || forums.length === 0} onClick={() => setCursorStack((items) => [...items, forums[forums.length - 1].documentId])}>›</button>
        </div>
      </div>

      {!canCreate && <p className="methodology-note">Your current role has read-only access to the forum directory. Contact your organisation administrator or field coordinator for changes.</p>}

      {createOpen && (
        <div className="registry-dialog-backdrop" role="presentation">
          <section className="registry-dialog forum-dialog" role="dialog" aria-modal="true" aria-labelledby="forum-dialog-title">
            <header className="registry-dialog-header">
              <div><span className="eyebrow">FIELD PLANNING</span><h2 id="forum-dialog-title">Create public forum</h2><p>Record the planned session details. Assignments and observation records are managed separately.</p></div>
              <button type="button" className="registry-dialog-close" aria-label="Close" onClick={() => !saving && setCreateOpen(false)} disabled={saving}>×</button>
            </header>
            {saveError && <div className="registry-error registry-form-error" role="alert"><CircleAlert size={18} /><p>{saveError}</p></div>}
            <form className="registry-form" onSubmit={(event) => void submitForum(event)}>
              <div className="registry-form-section"><h3>Session details</h3><div className="registry-form-grid">
                <label className="registry-field registry-field-wide">Forum / session title<input required minLength={3} maxLength={180} value={form.title} onChange={(e) => update('title', e.target.value)} placeholder="e.g. County budget public participation forum" /></label>
                <label className="registry-field">Public body<input required value={form.publicBody} onChange={(e) => update('publicBody', e.target.value)} placeholder="County government / ministry" /></label>
                <label className="registry-field">Department<input value={form.department} onChange={(e) => update('department', e.target.value)} /></label>
                <label className="registry-field registry-field-wide">Budget / programme context<input value={form.programmeContext} onChange={(e) => update('programmeContext', e.target.value)} /></label>
              </div></div>
              <div className="registry-form-section"><h3>Location & schedule</h3><div className="registry-form-grid">
                <label className="registry-field">County<input required value={form.county} onChange={(e) => update('county', e.target.value)} placeholder="County name" /></label>
                <label className="registry-field">Constituency<input value={form.constituency} onChange={(e) => update('constituency', e.target.value)} /></label>
                <label className="registry-field">Ward<input value={form.ward} onChange={(e) => update('ward', e.target.value)} /></label>
                <label className="registry-field">Venue<input required value={form.venue} onChange={(e) => update('venue', e.target.value)} /></label>
                <label className="registry-field">Forum date<input type="date" required value={form.eventDate} onChange={(e) => update('eventDate', e.target.value)} /></label>
                <label className="registry-field">Status<select value={form.status} onChange={(e) => update('status', e.target.value as ForumForm['status'])}><option value="planned">Planned</option><option value="scheduled">Scheduled</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
                <label className="registry-field">Start time<input type="time" required value={form.startTime} onChange={(e) => update('startTime', e.target.value)} /></label>
                <label className="registry-field">End time<input type="time" required min={form.startTime} value={form.endTime} onChange={(e) => update('endTime', e.target.value)} /></label>
              </div></div>
              <p className="registry-form-note"><MapPinned size={15} /> Forum records are stored within your active organisation. Creation is validated by the trusted backend and recorded in the organisation audit trail.</p>
              <footer className="registry-form-actions"><button type="button" className="registry-secondary-button" disabled={saving} onClick={() => setCreateOpen(false)}>Cancel</button><button type="submit" className="registry-primary-button" disabled={saving}>{saving ? <><RefreshCw size={15} /> Saving…</> : <><Plus size={16} /> Save forum</>}</button></footer>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
