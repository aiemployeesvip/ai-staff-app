import { useState } from 'react';
import { useStore } from '../store.jsx';
import { href } from '../router.jsx';
import { LOCATIONS } from '../data/mockData.js';
import { Icon } from './ui.jsx';
import * as api from '../api/client.js';
import { getTheme, toggleTheme } from '../theme.js';

const SECTIONS = [
  { title: null, items: [
    // Social media, Ads, Hire people, Reports and Browser agent now live on each employee's page.
    { page: 'team', label: 'My team', icon: 'team', badge: 'team', match: ['team', 'member', 'roles', 'job'] },
    { page: 'createEmployee', label: 'Create employee', icon: 'plus' },
    { page: 'tasks', label: 'Task queue', icon: 'list', badge: 'tasks' },
    { page: 'chat', label: 'Team chat', icon: 'chat', badge: 'chat' },
    { page: 'approvals', label: 'Approvals', icon: 'check', badge: 'approvals' },
  ] },
  { title: 'Workspace', items: [
    { page: 'email', label: 'Email', icon: 'mail', badge: 'email' },
    { page: 'workspace', label: 'Calendar', icon: 'calendar', query: { tab: 'Calendar' } },
    { page: 'workspace', label: 'Sheets & files', icon: 'sheets', query: { tab: 'Sheets & files' } },
  ] },
  { title: 'Setup', items: [
    { page: 'signins', label: 'Sign-ins', icon: 'check' },
    { page: 'payments', label: 'Payment methods', icon: 'card' },
    { page: 'audit', label: 'Audit log', icon: 'file' },
    { page: 'settings', label: 'Settings', icon: 'settings' },
    { page: 'onboarding', label: 'Business setup', icon: 'book' },
  ] },
];

export default function Sidebar({ route }) {
  const { state, actions } = useStore();
  const [theme, setThemeState] = useState(getTheme());
  const badges = {
    approvals: state.approvals.length ? { n: state.approvals.length, cls: 'tone-warn' } : null,
    chat: { n: 6, cls: 'tone-dark' },
    email: state.emails.some((e) => e.status === 'needs-you') ? { n: state.emails.filter((e) => e.status === 'needs-you').length, cls: 'tone-warn' } : null,
    // Things waiting for you on employees' pages: applicants to review (Hana), browser tasks (Mira, Website Manager)
    team: (() => {
      const n = state.candidates.filter((c) => c.stage === 'review').length
        + state.agentTasks.filter((t) => t.status === 'needs-you' || t.status === 'approval').length;
      return n ? { n, cls: 'tone-warn' } : null;
    })(),
    tasks: { n: state.tasks.filter((t) => t.status !== 'done').length, cls: 'tone-accent' },
  };
  const user = state.user;
  const initials = (user?.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const isActive = (it) => {
    const pages = it.match || [it.page];
    if (!pages.includes(route.page)) return false;
    if (it.query) return (route.query.get('tab') || 'Calendar') === it.query.tab;
    return true;
  };

  return (
    <nav aria-label="Main" className="sidebar">
      <div className="brand">
        <div aria-hidden="true" className="brand-mark">AI</div>
        <span className="brand-name">AI Employees</span>
      </div>
      <label className="loc-switch">
        <span className="stack" style={{ '--gap': '0px' }}>
          <span className="tiny muted">Location</span>
          <select value={state.location} onChange={(e) => actions.setLocation(e.target.value)} aria-label="Location">
            {LOCATIONS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </span>
      </label>

      {SECTIONS.map((sec) => (
        <div key={sec.title || 'main'} className="stack" style={{ '--gap': '2px' }}>
          {sec.title && <span className="nav-title">{sec.title}</span>}
          {sec.items.map((it) => {
            const b = it.badge && badges[it.badge];
            const active = isActive(it);
            return (
              <a key={it.label} href={href(it.page, null, it.query)} className={`nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}>
                <Icon name={it.icon} />
                {it.label}
                {b && <span className={`nav-badge ${b.cls}`}>{b.n}</span>}
              </a>
            );
          })}
        </div>
      ))}

      <div className="sidebar-foot">
        {!api.usingMockData && (
          <div className="tiny" style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--accent-soft)', color: 'var(--accent-ink)', lineHeight: 1.45 }}>
            <strong>Live:</strong> sign-in, Email, and computer tasks on the Browser agent page. Other pages still show sample data.
          </div>
        )}
        <button type="button" className={`btn ${state.pausedAll ? 'btn-primary' : 'btn-text-danger'}`}
          style={state.pausedAll ? undefined : { borderColor: '#E9B8B3', background: 'var(--danger-soft)' }}
          onClick={() => actions.setPauseAll(!state.pausedAll)}>
          <Icon name={state.pausedAll ? 'play' : 'pause'} size={16} />
          {state.pausedAll ? 'Resume entire team' : 'Pause entire team'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start', gap: 8 }}
          aria-pressed={theme === 'dark'} onClick={() => setThemeState(toggleTheme())}>
          <span aria-hidden="true" style={{ fontSize: 15, width: 16, textAlign: 'center' }}>{theme === 'dark' ? '☾' : '☀'}</span>
          {theme === 'dark' ? 'Dark mode' : 'Light mode'}
          <span className="tiny muted" style={{ marginLeft: 'auto' }}>Switch</span>
        </button>
        <div className="me">
          <span aria-hidden="true" className="avatar" style={{ width: 32, height: 32, borderRadius: 999, background: 'var(--gray-soft)', fontSize: 13, fontFamily: 'var(--font)' }}>{initials}</span>
          <div className="stack grow" style={{ '--gap': '0px' }}>
            <span className="small" style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.name}</span>
            <span className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.business} · {user?.role || 'Owner'}</span>
          </div>
          <button type="button" className="btn btn-sm btn-ghost" style={{ padding: '0 8px' }} aria-label="Sign out" title="Sign out" onClick={actions.signOut}>
            <Icon name="logout" size={16} />
          </button>
        </div>
      </div>
    </nav>
  );
}
