import { ArrowRight, Building2, ClipboardList, KeyRound, ShieldCheck, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../authentication/useAuth'

const platformModules = [
  {
    title: 'Organisation registry',
    description: 'Register and manage participating organisations, their status and onboarding.',
    path: '/app/organizations',
    icon: Building2,
    status: 'Next milestone',
  },
  {
    title: 'Administrator access',
    description: 'Prepare organisation administrators, role assignments and secure invitations.',
    path: '/app/users',
    icon: Users,
    status: 'Next milestone',
  },
  {
    title: 'Platform audit trail',
    description: 'Review privileged platform actions and administrative accountability records.',
    path: '/app/audit',
    icon: ClipboardList,
    status: 'Audit foundation',
  },
  {
    title: 'Platform security',
    description: 'Platform access is verified through the server-issued Firebase administrator claim.',
    path: '/app/settings',
    icon: KeyRound,
    status: 'Access control active',
  },
]

export function PlatformAdminDashboard() {
  const { user, profile } = useAuth()
  const displayName = profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Administrator'

  return (
    <div className="dashboard platform-dashboard">
      <section className="welcome-row">
        <div>
          <span className="eyebrow">PLATFORM OPERATIONS</span>
          <h1>Welcome, {displayName}</h1>
          <p>Manage CIVIC OBSERVE institutions, access and platform accountability.</p>
        </div>
        <div className="date-chip"><ShieldCheck size={16} /> Platform administrator access verified</div>
      </section>

      <section className="platform-security-banner" aria-label="Platform access status">
        <div className="platform-security-icon"><ShieldCheck size={21} /></div>
        <div>
          <strong>Secure platform session</strong>
          <p>Your platform-level access was confirmed using a verified Firebase custom claim. Organisation membership is not required for this role.</p>
        </div>
        <span className="platform-status-pill">Verified</span>
      </section>

      <section className="platform-section-heading">
        <div>
          <h2>Platform administration</h2>
          <p>Core controls for the multi-organisation platform</p>
        </div>
      </section>

      <section className="platform-module-grid" aria-label="Platform administration modules">
        {platformModules.map(({ title, description, path, icon: Icon, status }) => (
          <article className="platform-module-card" key={title}>
            <div className="platform-module-icon"><Icon size={20} /></div>
            <span className="platform-module-status">{status}</span>
            <h3>{title}</h3>
            <p>{description}</p>
            <Link to={path} className="platform-module-link">
              Open workspace <ArrowRight size={15} />
            </Link>
          </article>
        ))}
      </section>

      <section className="panel platform-next-steps">
        <div className="panel-heading">
          <div>
            <h2>Foundation checklist</h2>
            <p>What is in place before organisation onboarding begins</p>
          </div>
          <ShieldCheck size={20} />
        </div>
        <ul>
          <li><span className="check-mark">✓</span><span><strong>Authentication and protected access</strong><small>Email/Google sign-in flow and protected application routes are implemented; live provider verification remains a deployment test.</small></span></li>
          <li><span className="check-mark">✓</span><span><strong>Platform administrator claim</strong><small>Platform access is resolved independently of organisation membership.</small></span></li>
          <li><span className="check-pending">2</span><span><strong>Organisation registry and onboarding</strong><small>Next roadmap milestone: organisation records, licences and administrator invitations.</small></span></li>
          <li><span className="check-pending">3</span><span><strong>Role-based operational workspaces</strong><small>Seven role experiences will be completed against the approved data model and access rules.</small></span></li>
        </ul>
      </section>

      <footer className="dashboard-footer">CIVIC OBSERVE · Platform governance, evidence and public participation</footer>
    </div>
  )
}
