import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  ArrowRight,
  Building2,
  ClipboardList,
  Clock3,
  FileCheck2,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { httpsCallable } from 'firebase/functions'
import { Link } from 'react-router-dom'
import { functions } from '../../lib/firebase/client'
import { useAuth } from '../authentication/useAuth'

interface PlatformOverviewResponse {
  generatedAt: string
  metrics: {
    organizations: number
    activeOrganizations: number
    userProfiles: number
    platformAuditEvents: number
  }
  recentActivity: Array<{
    id: string
    action: string
    entityType: string
    summary: string
    createdAt: string | null
  }>
}

const platformModules = [
  {
    title: 'Organisation registry',
    description: 'Register participating institutions, maintain organisation records and administer licences.',
    path: '/app/organizations',
    icon: Building2,
    status: 'Next build module',
  },
  {
    title: 'Users & access',
    description: 'Manage platform identities, organisation administrators, invitations and role assignments.',
    path: '/app/users',
    icon: Users,
    status: 'Next build module',
  },
  {
    title: 'Platform audit trail',
    description: 'Inspect privileged actions, provisioning events and administrative accountability records.',
    path: '/app/audit',
    icon: ClipboardList,
    status: 'Audit foundation',
  },
  {
    title: 'Security & configuration',
    description: 'Review authentication posture, platform access controls and deployment readiness.',
    path: '/app/settings',
    icon: KeyRound,
    status: 'Access controls',
  },
]

const readinessItems = [
  {
    title: 'Identity and sign-in',
    description: 'Firebase authentication and protected application routing are implemented.',
    state: 'Implemented',
    tone: 'ready',
    icon: ShieldCheck,
  },
  {
    title: 'Platform administrator access',
    description: 'Server-issued custom claim and one-time bootstrap flow are implemented; live activation requires the callable backend to be deployed and configured.',
    state: 'Backend activation pending',
    tone: 'pending',
    icon: LockKeyhole,
  },
  {
    title: 'Firestore access policy',
    description: 'Organisation-scoped rules and platform claim checks are version-controlled; publication and live verification remain separate release steps.',
    state: 'Review before publish',
    tone: 'pending',
    icon: FileCheck2,
  },
]

const numberFormat = new Intl.NumberFormat('en-KE')
const dateTimeFormat = new Intl.DateTimeFormat('en-KE', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function PlatformAdminDashboard() {
  const { user, profile } = useAuth()
  const [overview, setOverview] = useState<PlatformOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  const loadOverview = useCallback(async () => {
    if (!functions) {
      setLoadError(true)
      setLoading(false)
      return
    }

    setLoading(true)
    setLoadError(false)

    try {
      const getOverview = httpsCallable<void, PlatformOverviewResponse>(
        functions,
        'getPlatformOverview',
      )
      const result = await getOverview()
      setOverview(result.data)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    async function refresh() {
      if (!functions) {
        if (active) {
          setLoadError(true)
          setLoading(false)
        }
        return
      }

      setLoading(true)
      setLoadError(false)

      try {
        const getOverview = httpsCallable<void, PlatformOverviewResponse>(
          functions,
          'getPlatformOverview',
        )
        const result = await getOverview()
        if (active) setOverview(result.data)
      } catch {
        if (active) setLoadError(true)
      } finally {
        if (active) setLoading(false)
      }
    }

    void refresh()
    return () => {
      active = false
    }
  }, [refreshKey])

  const displayName =
    profile?.displayName ||
    user?.displayName ||
    user?.email?.split('@')[0] ||
    'Administrator'

  const today = new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'full',
  }).format(new Date())

  const metrics = [
    { label: 'Registered organisations', value: overview?.metrics.organizations, icon: Building2, note: 'All platform organisations' },
    { label: 'Active organisations', value: overview?.metrics.activeOrganizations, icon: ShieldCheck, note: 'Currently active status' },
    { label: 'User profiles', value: overview?.metrics.userProfiles, icon: Users, note: 'Provisioned platform profiles' },
    { label: 'Platform audit events', value: overview?.metrics.platformAuditEvents, icon: ClipboardList, note: 'Recorded platform actions' },
  ]

  return (
    <div className="dashboard platform-dashboard">
      <section className="welcome-row platform-welcome">
        <div>
          <span className="eyebrow">CIVIC OBSERVE · PLATFORM CONTROL CENTRE</span>
          <h1>Good day, {displayName}</h1>
          <p>Central administration for institutions, access governance and public participation oversight.</p>
        </div>
        <div className="date-chip"><Activity size={16} /> {today}</div>
      </section>

      <section className="platform-security-banner" aria-label="Platform access status">
        <div className="platform-security-icon"><ShieldCheck size={21} /></div>
        <div className="platform-security-copy">
          <strong>Platform Super Admin session verified</strong>
          <p>This workspace is available because Firebase issued the platform administrator claim. Platform administration does not depend on organisation membership.</p>
        </div>
        <span className="platform-status-pill">Authorised session</span>
      </section>

      <section className="platform-live-section" aria-label="Live platform metrics">
        <div className="platform-live-heading">
          <div>
            <h2>Platform at a glance</h2>
            <p>Live totals retrieved securely from the platform backend.</p>
          </div>
          <button
            type="button"
            className="platform-refresh-button"
            onClick={() => setRefreshKey((current) => current + 1)}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'refresh-spinning' : ''} />
            Refresh
          </button>
        </div>

        {loadError && (
          <div className="notice notice-warning platform-load-notice" role="status">
            <Activity size={17} />
            <span>Live platform metrics are unavailable. Confirm that the platform overview callable function is deployed and try again. No sample figures are being displayed.</span>
          </div>
        )}

        <div className="platform-live-metrics">
          {metrics.map(({ label, value, icon: Icon, note }) => (
            <article className="platform-metric-card" key={label}>
              <div className="platform-metric-top">
                <span>{label}</span>
                <div className="metric-icon"><Icon size={18} /></div>
              </div>
              <strong>{loading ? '—' : value === undefined ? '—' : numberFormat.format(value)}</strong>
              <small>{loading ? 'Loading verified records' : loadError ? 'Backend data unavailable' : note}</small>
            </article>
          ))}
        </div>
      </section>

      <section className="platform-overview-heading">
        <div>
          <span className="eyebrow">ADMINISTRATION</span>
          <h2>Platform workspaces</h2>
          <p>Open a control area to manage the CIVIC OBSERVE platform.</p>
        </div>
        <span className="platform-overview-count">4 control areas</span>
      </section>

      <section className="platform-module-grid" aria-label="Platform administration modules">
        {platformModules.map(({ title, description, path, icon: Icon, status }) => (
          <article className="platform-module-card" key={title}>
            <div className="platform-module-top">
              <div className="platform-module-icon"><Icon size={20} /></div>
              <span className="platform-module-status">{status}</span>
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
            <Link to={path} className="platform-module-link">
              Open workspace <ArrowRight size={15} />
            </Link>
          </article>
        ))}
      </section>

      <section className="platform-lower-grid">
        <article className="panel platform-activity-panel">
          <div className="panel-heading">
            <div>
              <h2>Recent platform activity</h2>
              <p>Latest privileged events recorded by the backend</p>
            </div>
            <Clock3 size={19} />
          </div>
          {loading ? (
            <p className="platform-empty-state">Loading platform activity…</p>
          ) : overview?.recentActivity.length ? (
            <div className="platform-activity-list">
              {overview.recentActivity.map((event) => (
                <div className="platform-activity-row" key={event.id}>
                  <span className="platform-activity-dot" />
                  <div>
                    <strong>{event.action.replaceAll('.', ' ')}</strong>
                    <p>{event.summary}</p>
                    <small>{event.createdAt ? dateTimeFormat.format(new Date(event.createdAt)) : 'Time not available'} · {event.entityType}</small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="platform-empty-state">
              {loadError ? 'Activity cannot be retrieved until the backend is available.' : 'No platform audit activity has been recorded yet.'}
            </p>
          )}
        </article>

        <section className="panel platform-readiness-panel">
          <div className="panel-heading">
            <div>
              <h2>Platform foundation</h2>
              <p>Implementation and release readiness</p>
            </div>
            <ShieldCheck size={20} />
          </div>
          <div className="platform-readiness-list">
            {readinessItems.map(({ title, description, state, tone, icon: Icon }) => (
              <article className="platform-readiness-row" key={title}>
                <div className={`platform-readiness-icon ${tone}`}><Icon size={17} /></div>
                <div className="platform-readiness-copy">
                  <strong>{title}</strong>
                  <p>{description}</p>
                </div>
                <span className={`platform-readiness-state ${tone}`}>{state}</span>
              </article>
            ))}
          </div>
        </section>
      </section>

      <footer className="dashboard-footer">
        CIVIC OBSERVE · Institutional public participation observation and accountability
        {overview?.generatedAt && <span className="platform-updated-at">Data refreshed {dateTimeFormat.format(new Date(overview.generatedAt))}</span>}
      </footer>
    </div>
  )
}
