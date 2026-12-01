import {
  ArrowRight,
  Building2,
  ClipboardList,
  KeyRound,
  ShieldCheck,
  Users,
  Activity,
  LockKeyhole,
  FileCheck2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../authentication/useAuth'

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

export function PlatformAdminDashboard() {
  const { user, profile } = useAuth()
  const displayName =
    profile?.displayName ||
    user?.displayName ||
    user?.email?.split('@')[0] ||
    'Administrator'

  const today = new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'full',
  }).format(new Date())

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

      <section className="panel platform-readiness-panel">
        <div className="panel-heading">
          <div>
            <h2>Platform foundation</h2>
            <p>Implementation and release readiness at a glance</p>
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

      <footer className="dashboard-footer">
        CIVIC OBSERVE · Institutional public participation observation and accountability
      </footer>
    </div>
  )
}
