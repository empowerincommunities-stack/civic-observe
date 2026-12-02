import { useCallback, useEffect, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { httpsCallable } from 'firebase/functions'
import { functions } from '../../lib/firebase/client'

interface PlatformAuditEvent {
  id: string
  actorUid: string
  actorEmail: string
  action: string
  entityType: string
  entityId: string
  summary: string
  createdAt: string | null
}

interface AuditPageResponse {
  events: PlatformAuditEvent[]
  nextCursor: string | null
  generatedAt: string
}

const dateFormatter = new Intl.DateTimeFormat('en-KE', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function formatAction(value: string) {
  return value.replaceAll('.', ' ').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function PlatformAuditPage() {
  const [events, setEvents] = useState<PlatformAuditEvent[]>([])
  const [cursorStack, setCursorStack] = useState<string[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [generatedAt, setGeneratedAt] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const cursor = cursorStack[cursorStack.length - 1] ?? null

  const loadPage = useCallback(async () => {
    if (!functions) {
      setEvents([])
      setError(true)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(false)
    try {
      const listEvents = httpsCallable<
        { pageSize: number; cursor: string | null },
        AuditPageResponse
      >(functions, 'listPlatformAuditEvents')
      const result = await listEvents({ pageSize: 50, cursor })
      setEvents(result.data.events)
      setNextCursor(result.data.nextCursor)
      setGeneratedAt(result.data.generatedAt)
    } catch {
      setEvents([])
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

  return (
    <div className="dashboard registry-page platform-audit-page">
      <section className="registry-heading">
        <div>
          <span className="eyebrow">PLATFORM CONTROL · ACCOUNTABILITY</span>
          <h1>Platform audit trail</h1>
          <p>Review privileged platform events recorded by trusted backend workflows.</p>
        </div>
        <button
          type="button"
          className="platform-refresh-button"
          onClick={() => { setCursorStack([]); setRefreshKey((value) => value + 1) }}
          disabled={loading}
        >
          <RefreshCw size={15} className={loading ? 'refresh-spinning' : ''} />
          Refresh audit trail
        </button>
      </section>

      <section className="registry-summary-grid" aria-label="Audit summary">
        <article className="registry-summary-card">
          <span>Events on this page</span>
          <strong>{loading ? '—' : events.length}</strong>
          <small>Backend-recorded events</small>
          <ClipboardList size={19} />
        </article>
        <article className="registry-summary-card">
          <span>Audit integrity</span>
          <strong>Server</strong>
          <small>Written by trusted functions</small>
          <ShieldCheck size={19} />
        </article>
        <article className="registry-summary-card">
          <span>Page capacity</span>
          <strong>50</strong>
          <small>Maximum records per page</small>
          <ClipboardList size={19} />
        </article>
      </section>

      <section className="panel registry-table-panel">
        <div className="registry-toolbar">
          <div>
            <h2>Recorded platform events</h2>
            <p>Platform-level audit log · read-only access</p>
          </div>
          {generatedAt && <span className="registry-updated">Updated {dateFormatter.format(new Date(generatedAt))}</span>}
        </div>

        {error && (
          <div className="registry-error" role="alert">
            <CircleAlert size={18} />
            <div>
              <strong>Platform audit data unavailable</strong>
              <p>Confirm that listPlatformAuditEvents is deployed and this account has the Platform Super Admin claim. No sample events are displayed.</p>
              <button type="button" onClick={() => setRefreshKey((value) => value + 1)}>Try again</button>
            </div>
          </div>
        )}

        <div className="registry-table-wrap">
          <table className="registry-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Actor</th>
                <th>Entity</th>
                <th>Recorded</th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={4} className="registry-empty">Loading verified audit events…</td></tr>}
              {!loading && !error && events.map((event) => (
                <tr key={event.id}>
                  <td>
                    <div className="platform-audit-event">
                      <strong>{formatAction(event.action)}</strong>
                      <small>{event.summary}</small>
                      <small className="platform-user-uid">Event · {event.id}</small>
                    </div>
                  </td>
                  <td>
                    <strong>{event.actorEmail || 'System / email not recorded'}</strong>
                    {event.actorUid && <small className="platform-user-uid">{event.actorUid}</small>}
                  </td>
                  <td>
                    <strong>{formatAction(event.entityType)}</strong>
                    {event.entityId && <small className="platform-user-uid">{event.entityId}</small>}
                  </td>
                  <td className="registry-date">{event.createdAt ? dateFormatter.format(new Date(event.createdAt)) : '—'}</td>
                </tr>
              ))}
              {!loading && !error && events.length === 0 && (
                <tr><td colSpan={4} className="registry-empty">No platform-level audit events have been recorded yet. Organisation-specific audit events are stored separately within each organisation.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="registry-pagination">
          <span>{loading ? 'Loading audit trail…' : `Showing ${events.length} events on this page`}</span>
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
              disabled={loading || !nextCursor || events.length === 0}
              onClick={() => setCursorStack((items) => [...items, events[events.length - 1].id])}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>

      <p className="platform-users-note">
        This view currently covers platform-level events. Institutional audit records remain tenant-scoped and are not mixed into the platform log.
      </p>
      <footer className="dashboard-footer">
        CIVIC OBSERVE · Platform audit events are read from the protected backend.
      </footer>
    </div>
  )
}
