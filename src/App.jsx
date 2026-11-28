import { useState, useEffect } from 'react';
import { useStore } from './store.jsx';
import { useRoute } from './router.jsx';
import Sidebar from './components/Sidebar.jsx';
import Unlock from './pages/Unlock.jsx';
import { getLicense } from './api/client.js';
import TextnowBanner from './components/TextnowBanner.jsx';

import Dashboard from './pages/Dashboard.jsx';
import TasksCalendar from './pages/TasksCalendar.jsx';
import Workspace from './pages/Workspace.jsx';
import Payments from './pages/Payments.jsx';
import Login from './pages/Login.jsx';
import Member from './pages/Member.jsx';
import SignIns from './pages/SignIns.jsx';
import TrainAI from './pages/TrainAI.jsx';
import PhoneSetup from './pages/PhoneSetup.jsx';
import AuditLog from './pages/AuditLog.jsx';

// Page name in the URL (#/<name>) -> component
export const PAGES = {
  team: Dashboard,
  tasks: TasksCalendar,
  workspace: Workspace,
  payments: Payments,
  member: Member,
  signins: SignIns,
  phone: PhoneSetup,
  train: TrainAI,
  audit: AuditLog,
};

// Pages shown full-screen, without the side menu
const FULL_SCREEN = new Set([]);

// These work areas now live on an employee's page. Old links (#/ads, #/hiring?…) open that tab instead.
// [role that owns it, tab name]. If nobody in that role is hired, the page opens on its own as before.
const MOVED_TO_EMPLOYEE = {
  social: ['social', 'Social media'],
};

function movedTo(route, team) {
  if (route.page === 'team' || route.page === 'hire') return '#/member/zoe';   // no team dashboard; land on the Manager
  if (['preview', 'knowledge', 'practice'].includes(route.page)) return '#/member/zoe';   // removed pages
  if (route.page === 'apps') return '#/payments';   // Connected apps -> Payment methods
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
  // License gate: a 402 from the server means this copy isn't licensed -> show the unlock screen.
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    const check = () => getLicense().then((l) => setLocked(l && l.ok === false)).catch(() => {});
    check();
    const onBlocked = (e) => { if (e.detail?.status === 402) setLocked(true); };
    window.addEventListener('license:blocked', onBlocked);
    return () => window.removeEventListener('license:blocked', onBlocked);
  }, []);
  if (locked) return <Unlock onDone={() => setLocked(false)} />;
  const Page = PAGES[route.page] || Dashboard;
  const [navOpen, setNavOpen] = useState(false);
  // Close the mobile menu whenever you navigate, so it doesn't stay over the page.
  useEffect(() => { setNavOpen(false); }, [route.page, route.param]);

  // Not signed in: show the sign-in screen. After signing in you land on the page you asked for.
  if (!state.user) return <Login route={route} />;
  if (route.page === 'login') { window.location.hash = '#/member/zoe'; return null; }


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
          <TextnowBanner />
          <Page route={route} />
        </main>
      </div>
    </>
  );
}
