import { useEffect, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  ClipboardCheck,
  FileBarChart,
  MapPinned,
  RefreshCw,
} from 'lucide-react'
import {
  collection,
  getCountFromServer,
} from 'firebase/firestore'
import { db } from '../../lib/firebase/client'
import { useAuth } from '../authentication/useAuth'
import { PlatformAdminDashboard } from '../administration/PlatformAdminDashboard'

interface DashboardCounts {
  forums: number
  assignments: number
  reports: number
}

export function DashboardPage() {
  const { membership, profile, status } = useAuth()

  if (status === 'platform_admin') return <PlatformAdminDashboard />
  const [counts, setCounts] = useState<DashboardCounts | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      if (!db || !membership?.organizationDocId) {
        setLoading(false)
        return
      }

      setLoading(true)
      setLoadError(false)

      try {
        const orgId = membership.organizationDocId
        const [forums, assignments, reports] = await Promise.all([
          getCountFromServer(collection(db, 'organizations', orgId, 'forums')),
          getCountFromServer(collection(db, 'organizations', orgId, 'assignments')),
          getCountFromServer(collection(db, 'organizations', orgId, 'reports')),
        ])

        if (!active) return

        setCounts({
          forums: forums.data().count,
          assignments: assignments.data().count,
          reports: reports.data().count,
        })
      } catch {
        if (active) setLoadError(true)
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadDashboard()

    return () => {
      active = false
    }
  }, [membership?.organizationDocId])

  const firstName =
    profile?.displayName?.split(' ')[0] || 'there'

  const metrics = [
    { label: 'Public forums', value: counts?.forums, icon: MapPinned },
    { label: 'Assignments', value: counts?.assignments, icon: ClipboardCheck },
    { label: 'Reports', value: counts?.reports, icon: FileBarChart },
  ]

  return (
    <div className="dashboard">
      <section className="welcome-row">
        <div>
          <span className="eyebrow">INSTITUTIONAL WORKSPACE</span>
          <h1>Good day, {firstName}</h1>
          <p>Monitor public participation activities and field operations.</p>
        </div>
        <div className="date-chip">
          <Activity size={16} />
          Live organization data
        </div>
      </section>

      {loadError && (
        <div className="notice notice-error dashboard-notice">
          <Activity size={18} />
          <span>
            Dashboard data could not be loaded. Check your access permissions
            and Firestore configuration.
          </span>
        </div>
      )}

      <section className="metric-grid" aria-label="Organization metrics">
        {metrics.map(({ label, value, icon: Icon }) => (
          <article className="metric-card" key={label}>
            <div className="metric-top">
              <span>{label}</span>
              <div className="metric-icon"><Icon size={19} /></div>
            </div>
            <strong className="metric-value">
              {loading ? '—' : value?.toLocaleString() ?? '—'}
            </strong>
            <span className="metric-foot">
              {loading ? 'Loading records' : 'Records in this organization'}
            </span>
          </article>
        ))}
      </section>

      <section className="dashboard-grid">
        <article className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <h2>Observation operations</h2>
              <p>Field collection and verification workspace</p>
            </div>
            <ClipboardCheck size={20} />
          </div>

          <div className="operation-list">
            <div className="operation-row">
              <span className="operation-number">01</span>
              <div><strong>F1a · Plenary contributions</strong><span>Speaker and contribution log</span></div>
              <ArrowUpRight size={17} />
            </div>
            <div className="operation-row">
              <span className="operation-number">02</span>
              <div><strong>F1b · Ward contributions</strong><span>Ward speaker and contribution log</span></div>
              <ArrowUpRight size={17} />
            </div>
            <div className="operation-row">
              <span className="operation-number">03</span>
              <div><strong>F2 · Process summary</strong><span>Attendance and ward process observations</span></div>
              <ArrowUpRight size={17} />
            </div>
            <div className="operation-row">
              <span className="operation-number">04</span>
              <div><strong>F3 · Records verification</strong><span>County records collection checklist</span></div>
              <ArrowUpRight size={17} />
            </div>
          </div>
          <p className="methodology-note">
            Form structures will follow the approved observation methodology.
          </p>
        </article>

        <article className="panel system-panel">
          <div className="panel-heading">
            <div>
              <h2>Workspace status</h2>
              <p>Application connection overview</p>
            </div>
              <RefreshCw size={19} />
          </div>
          <div className="system-status-row">
            <span className="status-indicator" />
            <div><strong>Authenticated session</strong><span>Your account is signed in</span></div>
          </div>
          <div className="system-status-row">
            <span className="status-indicator status-pending" />
            <div><strong>Field synchronization</strong><span>Offline sync implementation pending</span></div>
          </div>
          <div className="system-status-row">
            <span className="status-indicator status-pending" />
            <div><strong>Reporting services</strong><span>Report generation implementation pending</span></div>
          </div>
        </article>
      </section>

      <footer className="dashboard-footer">
        CIVIC OBSERVE · Evidence, accountability and public participation
      </footer>
    </div>
  )
}
