import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Filter,
  Landmark,
  MapPin,
  Menu,
  MessageSquareText,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'

const metrics = [
  { label: 'Public participation forums', value: '128', change: '+12.4%', detail: 'Illustrative activity', icon: CalendarDays, tone: 'teal' },
  { label: 'Residents observed', value: '4,862', change: '+8.2%', detail: 'Illustrative records', icon: Users, tone: 'blue' },
  { label: 'Speaking turns documented', value: '2,341', change: '+16.8%', detail: 'Illustrative records', icon: MessageSquareText, tone: 'violet' },
  { label: 'Official responses tracked', value: '1,706', change: '+6.1%', detail: 'Illustrative records', icon: ClipboardCheck, tone: 'amber' },
]

const activity = [
  { title: 'Public participation on FY 2026/27 county budget', place: 'Mombasa · Mvita', date: 'Today, 10:35 AM', status: 'Observation in progress', tone: 'live' },
  { title: 'Ward development priorities consultation', place: 'Kilifi · Tezo', date: 'Today, 9:10 AM', status: 'Records under review', tone: 'review' },
  { title: 'County fiscal strategy paper forum', place: 'Nairobi · Westlands', date: 'Yesterday, 2:45 PM', status: 'Report submitted', tone: 'done' },
  { title: 'Annual development plan public hearing', place: 'Kisumu · Kisumu Central', date: 'Yesterday, 11:20 AM', status: 'Follow-up required', tone: 'pending' },
]

const counties = [
  { name: 'Nairobi', forums: 24, coverage: 92 },
  { name: 'Mombasa', forums: 18, coverage: 84 },
  { name: 'Kisumu', forums: 15, coverage: 76 },
  { name: 'Kiambu', forums: 13, coverage: 69 },
  { name: 'Kilifi', forums: 11, coverage: 62 },
]

export function PublicPreviewPage() {
  return (
    <main className="public-preview">
      <aside className="preview-sidebar">
        <Link to="/preview" className="preview-brand">
          <span className="preview-brand-mark"><Landmark size={22} /></span>
          <span><strong>CIVIC OBSERVE</strong><small>PUBLIC PARTICIPATION INTELLIGENCE</small></span>
        </Link>
        <div className="preview-nav-label">WORKSPACE PREVIEW</div>
        <nav className="preview-nav" aria-label="Preview navigation">
          <a className="selected" href="#overview"><Activity size={17} /> Overview</a>
          <a href="#forums"><CalendarDays size={17} /> Public forums</a>
          <a href="#observations"><MessageSquareText size={17} /> Observations</a>
          <a href="#coverage"><MapPin size={17} /> County coverage</a>
          <a href="#reports"><FileText size={17} /> Reports</a>
        </nav>
        <div className="preview-sidebar-bottom">
          <div className="preview-sidebar-note"><ShieldCheck size={16} /><span><strong>Secure by design</strong><small>Real workspaces require authorised access.</small></span></div>
          <Link to="/sign-in" className="preview-signin">Sign in to your workspace <ChevronRight size={15} /></Link>
        </div>
      </aside>

      <section className="preview-main">
        <header className="preview-topbar">
          <div className="preview-mobile-brand"><Landmark size={19} /><strong>CIVIC OBSERVE</strong></div>
          <div className="preview-crumb">Platform overview <span>/</span> Dashboard</div>
          <div className="preview-top-actions"><span className="preview-sample-pill"><span /> SAMPLE DATA · PREVIEW</span><button type="button" aria-label="Notifications"><Bell size={18} /></button><span className="preview-avatar">CO</span></div>
        </header>

        <div className="preview-content" id="overview">
          <div className="preview-welcome">
            <div><span className="preview-eyebrow">CIVIC OBSERVE · PLATFORM INTELLIGENCE</span><h1>Good morning</h1><p>A consolidated view of public participation observation and accountability activity.</p></div>
            <div className="preview-date"><CalendarDays size={16} /> Tuesday, 1 December 2026</div>
          </div>

          <div className="preview-demo-notice"><Activity size={17} /><div><strong>Interactive product preview</strong><span>These illustrative figures and records are sample data for interface testing. They are not live institutional records.</span></div><span className="preview-demo-tag">DEMO</span></div>

          <section className="preview-metrics" aria-label="Illustrative platform metrics">
            {metrics.map(({ label, value, change, detail, icon: Icon, tone }) => <article className="preview-metric" key={label}><div className="preview-metric-head"><span>{label}</span><i className={tone}><Icon size={18} /></i></div><strong>{value}</strong><div className="preview-metric-foot"><span><ArrowUpRight size={13} /> {change}</span><small>{detail}</small></div></article>)}
          </section>

          <section className="preview-primary-grid">
            <article className="preview-panel preview-chart-panel" id="forums">
              <div className="preview-panel-heading"><div><h2>Participation activity</h2><p>Illustrative forums monitored over the last 7 months</p></div><button type="button" className="preview-filter"><Filter size={14} /> Last 7 months</button></div>
              <div className="preview-chart-legend"><span><i /> Forums observed</span><span><i /> Reports submitted</span></div>
              <div className="preview-chart">
                <div className="preview-y-labels"><span>40</span><span>30</span><span>20</span><span>10</span><span>0</span></div>
                <div className="preview-chart-area">
                  {[['Jun',22,13],['Jul',29,18],['Aug',25,16],['Sep',34,23],['Oct',30,21],['Nov',38,27],['Dec',33,25]].map(([month, forums, reports]) => <div className="preview-chart-column" key={month}><div className="preview-bars"><span style={{height:`${Number(forums)*2.2}px`}} /><span style={{height:`${Number(reports)*2.2}px`}} /></div><small>{month}</small></div>)}
                </div>
              </div>
            </article>
            <article className="preview-panel preview-coverage-panel" id="coverage">
              <div className="preview-panel-heading"><div><h2>County coverage</h2><p>Illustrative observation footprint</p></div><MapPin size={18} /></div>
              <div className="preview-county-list">{counties.map((county) => <div className="preview-county" key={county.name}><div><strong>{county.name}</strong><span>{county.forums} forums</span></div><div className="preview-progress"><i style={{width:`${county.coverage}%`}} /></div><b>{county.coverage}%</b></div>)}</div>
              <a href="#reports" className="preview-text-link">View coverage summary <ArrowUpRight size={14} /></a>
            </article>
          </section>

          <section className="preview-panel preview-activity-panel" id="observations">
            <div className="preview-panel-heading"><div><h2>Recent observation activity</h2><p>Sample records showing the operational workflow</p></div><button type="button" className="preview-search"><Search size={15} /> Search activity</button></div>
            <div className="preview-activity-table-wrap"><table className="preview-activity-table"><thead><tr><th>Forum / activity</th><th>Location</th><th>Last updated</th><th>Workflow status</th></tr></thead><tbody>{activity.map((item) => <tr key={item.title}><td><strong>{item.title}</strong></td><td>{item.place}</td><td>{item.date}</td><td><span className={`preview-status ${item.tone}`}>{item.tone === 'done' ? <CheckCircle2 size={13} /> : <span className="preview-status-dot" />}{item.status}</span></td></tr>)}</tbody></table></div>
            <div className="preview-table-footer"><span>Showing 4 illustrative records</span><a href="#reports">Explore reporting workspace <ArrowUpRight size={14} /></a></div>
          </section>

          <footer className="preview-footer"><span>CIVIC OBSERVE · Evidence, accountability and public participation</span><span>Public preview · No live data connected</span></footer>
        </div>
      </section>
    </main>
  )
}
