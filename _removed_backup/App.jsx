import { useState, useEffect } from 'react';
import { useStore } from './store.jsx';
import { useRoute } from './router.jsx';
import Sidebar from './components/Sidebar.jsx';

import Dashboard from './pages/Dashboard.jsx';
import RoleSetup from './pages/RoleSetup.jsx';
import Approvals from './pages/Approvals.jsx';
import Tasks from './pages/Tasks.jsx';
import Social from './pages/Social.jsx';
import Email from './pages/Email.jsx';
import Ads from './pages/Ads.jsx';
import Hiring from './pages/Hiring.jsx';
import Job from './pages/Job.jsx';
import BrowserAgent from './pages/BrowserAgent.jsx';
import Login from './pages/Login.jsx';
import Member from './pages/Member.jsx';
import TeamChat from './pages/TeamChat.jsx';
import Reports from './pages/Reports.jsx';
import Workspace from './pages/Workspace.jsx';
import Payments from './pages/Payments.jsx';
import SignIns from './pages/SignIns.jsx';
import AuditLog from './pages/AuditLog.jsx';
import Settings from './pages/Settings.jsx';
import Onboarding from './pages/Onboarding.jsx';
import CreateEmployee from './pages/CreateEmployee.jsx';

// Page name in the URL (#/<name>) -> component
export const PAGES = {
  team: Dashboard,
  createEmployee: CreateEmployee,
  roles: RoleSetup,
  approvals: Approvals,
  tasks: Tasks,
  member: Member,
  chat: TeamChat,
  reports: Reports,
  workspace: Workspace,
  payments: Payments,
  signins: SignIns,
  social: Social,
  email: Email,
  ads: Ads,
  hiring: Hiring,
  job: Job,
  agent: BrowserAgent,
  audit: AuditLog,
  settings: Settings,
  onboarding: Onboarding,
};

// Pages shown full-screen, without the side menu
const FULL_SCREEN = new Set(['onboarding']);

// These work areas now live on an employee's page. Old links (#/ads, #/hiring?…) open that tab instead.
// [role that owns it, tab name]. If nobody in that role is hired, the page opens on its own as before.
const MOVED_TO_EMPLOYEE = {
  social: ['social', 'Social media'],
  ads: ['ads', 'Ads'],
  hiring: ['hr', 'Hire people'],
  reports: ['website', 'Reports'],
  agent: ['website', 'Browser agent'],
};

function movedTo(route, team) {
  if (route.page === 'hire') return '#/team?section=hire';   // hiring AI employees now happens on My team
  if (['preview', 'knowledge', 'practice'].includes(route.page)) return '#/team';   // removed pages
  if (route.page === 'apps') return '#/payments';   // Connected apps was replaced by Payment methods
  const m = MOVED_TO_EMPLOYEE[route.page];
  const owner = m && team.find((t) => t.roleId === m[0]);
  if (!owner) return null;
  const q = new URLSearchParams(route.query);
  q.set('tab', m[1]);
  return `#/member/${owner.id}?${q}`;
}

export default function App() {
  const route = useRoute();
  const { state, actions } = useStore();
  const Page = PAGES[route.page] || Dashboard;
  const [navOpen, setNavOpen] = useState(false);
  // Close the mobile menu whenever you navigate, so it doesn't stay over the page.
  useEffect(() => { setNavOpen(false); }, [route.page, route.param]);

  // Not signed in: show the sign-in screen. After signing in you land on the page you asked for.
  if (!state.user) return <Login route={route} />;
  if (route.page === 'login') { window.location.hash = '#/team'; return null; }

  // New signups go through onboarding (agreement + phone setup). Returning users are never forced here.
  if (state.pendingOnboarding && route.page !== 'onboarding') {
    window.location.hash = '#/onboarding';
    return null;
  }

  const redirect = movedTo(route, state.team);
  if (redirect) { window.location.replace(redirect); return null; }

  const banner = state.pausedAll && (
    <div role="status" className="pause-banner">
      Your entire AI team is paused. Nobody is answering calls, chats or emails.
      <button type="button" onClick={() => actions.setPauseAll(false)}>Resume everyone</button>
    </div>
  );

  if (FULL_SCREEN.has(route.page)) {
    return <>{banner}<Page route={route} /></>;
  }
  return (
    <>
      {banner}
      <div className="mobile-topbar">
        <button type="button" className="hamburger" aria-label="Open menu" aria-expanded={navOpen} onClick={() => setNavOpen((v) => !v)}>
          <span /><span /><span />
        </button>
        <div className="brand" style={{ padding: 0 }}>
          <div aria-hidden="true" className="brand-mark" style={{ width: 26, height: 26, fontSize: 13 }}>AI</div>
          <span className="brand-name" style={{ fontSize: 16 }}>AI Employees</span>
        </div>
      </div>
      <div className={`app${navOpen ? ' nav-open' : ''}`}>
        <button type="button" className="nav-backdrop" aria-label="Close menu" tabIndex={navOpen ? 0 : -1} onClick={() => setNavOpen(false)} />
        <Sidebar route={route} />
        <main className="main">
          <Page route={route} />
        </main>
      </div>
    </>
  );
}
