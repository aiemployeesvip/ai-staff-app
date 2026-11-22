import { useEffect, useState } from 'react';
import { useStore, memberById, memberTasks, nowLine } from '../store.jsx';
import { Link } from '../router.jsx';
import { MEMBER_DETAIL, SHEET_NAMES, TEAM_DAY } from '../data/mockData.js';
import { Avatar, Chips, EmbeddedContext, Icon, Progress, StatusPill, Tabs, fmtHour } from '../components/ui.jsx';
import SocialComposer from './SocialComposer.jsx';
import SiteTabs from '../components/SiteTabs.jsx';
import { ImageStudio, AudioStudio, VideoStudioAI, ThreeDStudio } from '../components/MediaStudios.jsx';
import ChatCenter from './ChatCenter.jsx';
import NotificationsTab from './NotificationsTab.jsx';
import Analytics from './Analytics.jsx';
import SITES from '../data/sites.js';

// Work areas that live on an employee's own page, as extra tabs.
// count(state) → a number badge on the tab (e.g. things waiting for you).
// Every employee has Site tabs: the websites their job happens on (ids from desktop/sites.cjs).
// You sign in once on this computer; the employee works in them and you can open any to check.
const byGroup = (...g) => SITES.filter((x) => g.includes(x.group)).map((x) => x.id);
export const ROLE_SITES = {
  social: { sites: ['instagram', 'facebook', 'tiktok', 'linkedin', 'x', 'youtube', 'gmail', 'outlookmail', 'yahoomail', 'protonmail', 'icloudmail', 'zohomail', 'aolmail', 'gmx'], intro: 'Sign in to each social account once on this computer, plus your email inboxes (Zoe sends newsletters and review requests). Gmail shares your Google sign-in; Outlook your Microsoft one.' },
  video: { sites: [], intro: 'Remy creates everything in the in-app studios, so there are no outside sites to sign into.' },
  messenger: { sites: ['whatsapp', 'messenger', 'igdm', 'xdm', 'tiktokdm', 'telegram', 'discord', 'googlechat', 'slack', 'teams', 'linkedin'], intro: 'Your chat inboxes, handled by Zoe. Sign in to each once on this computer (WhatsApp and Telegram use a QR code). Facebook Messenger uses your Facebook sign-in; Instagram DMs, X Messages and TikTok Messages use those same sign-ins. Zoe drafts replies for your OK and never sends without you.' },
};
const siteTab = (roleId, label = 'Site tabs') => ({ label, render: () => <SiteTabs only={ROLE_SITES[roleId].sites} intro={ROLE_SITES[roleId].intro} /> });

// Work areas that live on an employee's own page, as extra tabs.
// count(state) → a number badge on the tab (e.g. things waiting for you). info: true = just a count, not "needs you".
export const ROLE_TABS = {
  social: [
    { label: 'Social media', render: () => <SocialComposer /> },
    { label: 'Messages', render: () => <ChatCenter /> },
    { label: 'Notifications', render: () => <NotificationsTab sites={ROLE_SITES.social.sites} memberId="zoe" /> },
  ],
  video: [
    { label: 'Image Studio', render: () => <ImageStudio /> },
    { label: 'Video Studio', render: () => <VideoStudioAI /> },
    { label: 'Audio Studio', render: () => <AudioStudio /> },
    { label: '3D Studio', render: () => <ThreeDStudio /> },
  ],
};

const KIND = { meet: ['var(--blue-soft)', 'var(--blue-ink)'], out: ['var(--accent-soft)', 'var(--accent-ink)'], fu: ['var(--warn-soft)', 'var(--warn-ink)'] };
const STAGE = { 'New': 'gray', 'Contacted': 'blue', 'Replied': 'warn', 'Meeting booked': 'accent', 'Not interested': 'danger' };
const DAYS = [['Mon', 9], ['Tue', 10], ['Wed', 11], ['Thu', 12], ['Fri', 13]];
const SOURCE_TONE = { you: 'blue', default: 'purple', role: 'gray' };
const SOURCE_LABEL = { you: 'You asked', default: 'Default action', role: 'Regular duty' };
const HOUR = 60; // px per hour in the calendar
// Roles that have their own page in the app
const ROLE_PAGE = {};

// Members without full sample data get a simple version built from the team day plan.
function detailFor(member) {
  if (MEMBER_DETAIL[member.id]) return MEMBER_DETAIL[member.id];
  const day = (TEAM_DAY[member.id] || []).map(([s, e, t]) => ({ day: 0, start: s, end: e, title: t, kind: 'out' }));
  // New employees (e.g. from Create a role) start with an empty work log.
  return {
    supports: 'just joined your team', queue: [], week: [['0', 'Tasks done'], ['0', 'Waiting for you']], calendar: day,
    sheetName: SHEET_NAMES[member.id] || 'Work log', sheetColumns: ['Date', 'What', 'Result'],
    sheetRows: [],
    files: [{ type: 'XLS', name: SHEET_NAMES[member.id] || 'Work log', desc: 'Everything ' + member.name + ' does will be logged here.', updated: 'Today' }],
    activity: [{ time: 'Today', what: `Joined your team as ${member.role}`, where: 'Create a role' }],
  };
}

export default function Member({ route }) {
  const { state } = useStore();
  const member = memberById(state.team, route.param) || state.team[0];
  const d = detailFor(member);
  const { active, queued } = memberTasks(state.tasks, member.id);
  const firstTab = () => (ROLE_TABS[member.roleId]?.[0]?.label) || 'Overview';
  const [tab, setTab] = useState(route.query.get('tab') || firstTab());
  // Follow links that point at a tab (e.g. #/member/max?tab=Ads), also when already on this page.
  useEffect(() => { setTab(route.query.get('tab') || firstTab()); }, [route.param, route.query.get('tab')]); // eslint-disable-line react-hooks/exhaustive-deps
  const [stage, setStage] = useState('All');
  const rows = stage === 'All' ? d.sheetRows : d.sheetRows.filter((r) => r[3] === stage);
  // Roles you created get their Site tabs from what you picked (Create a role).
  const customRole = state.customRoles.find((r) => r.id === member.roleId);
  const roleTabs = ROLE_TABS[member.roleId] || (customRole ? [{ label: 'Site tabs', render: () => (
    <SiteTabs only={customRole.sites} extra={customRole.extraSites}
      intro={`${member.name}’s sites, from when you created the ${customRole.name} role. Sign in once on this computer.`} />
  ) }] : []);
  const roleTab = roleTabs.find((t) => t.label === tab);

  return (
    <>
      <Link to="team" className="small" style={{ fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }}>
        <Icon name="back" size={16} strokeWidth={2.5} />Back to my team</Link>

      <header className="inline between" style={{ gap: 20 }}>
        <div className="inline" style={{ gap: 16 }}>
          <Avatar person={member} size={64} />
          <div className="stack" style={{ '--gap': '4px' }}>
            <div className="inline" style={{ gap: 10 }}>
              <h1 style={{ font: '600 28px var(--display)' }}>{member.name}</h1>
              <StatusPill status={member.status} pausedAll={state.pausedAll} />
            </div>
            <span className="muted">{member.role} · {d.supports}</span>
          </div>
        </div>
        <div className="inline" style={{ gap: 12 }}>
          {ROLE_PAGE[member.roleId] && <Link to={ROLE_PAGE[member.roleId][0]} className="btn btn-primary">Open {ROLE_PAGE[member.roleId][1]}</Link>}
        </div>
      </header>

      <Tabs label={`${member.name}'s workspace`} value={tab} onChange={setTab}
        tabs={[
          ...roleTabs.map((t) => { const n = t.count?.(state); return n ? { label: t.label, count: n } : t.label; }),
          ...(member.roleId === 'social' ? ['Analytics'] : [])]} />

      {roleTab && <EmbeddedContext.Provider value>{roleTab.render(route)}</EmbeddedContext.Provider>}

      {tab === 'Overview' && (
        <div className="row">
          <div className="col" style={{ flex: '2 1 520px' }}>
            <section aria-labelledby="now-h" className="card stack" style={{ padding: 24, border: '2px solid var(--accent)', '--gap': '16px' }}>
              <h2 id="now-h" className="label-caps inline" style={{ color: 'var(--accent-ink)' }}><span className="dot" style={{ width: 8, height: 8 }} />Working on now</h2>
              <p style={{ font: '600 22px var(--display)', lineHeight: 1.35 }}>{nowLine(member, state.tasks, state.pausedAll)}</p>
              {active && (
                <div className="stack" style={{ '--gap': '8px' }}>
                  <div className="inline between small"><span className="ink2">Progress</span><strong>{active.progress || 0}%</strong></div>
                  <Progress value={active.progress || 0} label="Task progress" />
                </div>
              )}
              <div className="inline" style={{ gap: 10 }}>
                <button type="button" className="btn btn-sm">Watch live</button>
                <button type="button" className="btn btn-sm">Pause this task</button>
              </div>
            </section>
            <section aria-labelledby="next-h" className="card" style={{ overflow: 'hidden' }}>
              <div className="card-head"><h2 id="next-h" className="h2">Up next</h2><Link to="tasks" query={{ member: member.id }} className="btn btn-sm btn-dashed">+ Give {member.name} a task</Link></div>
              {queued.length === 0 && <div className="card-row muted">Nothing queued.</div>}
              {queued.map((q, i) => (
                <div key={q.id} className="card-row">
                  <span className="small muted" style={{ flex: '0 0 24px', fontWeight: 700 }}>{i + 1}</span>
                  <span className="grow" style={{ flex: '1 1 240px' }}>{q.title}</span>
                  <span className={`pill tone-${SOURCE_TONE[q.source] || 'gray'}`}>{SOURCE_LABEL[q.source] || 'Task'}</span>
                </div>
              ))}
              {queued.length > 0 && <Link to="tasks" className="card-row small" style={{ fontWeight: 600, textDecoration: 'none' }}>Reorder or reassign in the task queue →</Link>}
            </section>
          </div>
          <section aria-labelledby="wk-h" className="card card-pad stack" style={{ flex: '1 1 300px', '--gap': '14px' }}>
            <h2 id="wk-h" className="h2">This week</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 12 }}>
              {d.week.map(([n, l]) => (
                <div key={l} className="soft-box stack" style={{ '--gap': '2px' }}><span style={{ font: '600 26px var(--display)' }}>{n}</span><span className="tiny muted">{l}</span></div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'Calendar' && (
        <section aria-label={`${member.name}'s calendar`} className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head"><h2 className="h2">Nov 9 – 13</h2><button type="button" className="btn btn-sm btn-primary">+ New event</button></div>
          <div className="table-wrap">
            <div style={{ minWidth: 820, display: 'grid', gridTemplateColumns: '64px repeat(5, minmax(0,1fr))' }}>
              <div style={{ borderBottom: '1px solid var(--border)' }} />
              {DAYS.map(([dow, num], i) => (
                <div key={dow} style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)', borderLeft: '1px solid var(--border-soft)', background: i === 0 ? 'var(--accent-soft)' : undefined }}>
                  <span className="tiny muted" style={{ fontWeight: 600 }}>{dow} </span><span style={{ font: '600 18px var(--display)' }}>{num}</span>
                </div>
              ))}
              <div style={{ position: 'relative', height: 10 * HOUR }}>
                {Array.from({ length: 10 }, (_, h) => <span key={h} className="tiny muted" style={{ position: 'absolute', right: 8, top: h * HOUR + 2 }}>{fmtHour(h + 8)}</span>)}
              </div>
              {DAYS.map(([dow], i) => (
                <div key={dow} className="calendar-col" style={{ height: 10 * HOUR, borderLeft: '1px solid var(--border-soft)', '--hour': HOUR + 'px' }}>
                  {d.calendar.filter((e) => e.day === i).map((e, j) => {
                    const [bg, ink] = KIND[e.kind] || KIND.out;
                    return (
                      <div key={j} className="cal-event" style={{ top: (e.start - 8) * HOUR, height: (e.end - e.start) * HOUR - 2, background: bg, borderLeft: `4px solid ${ink}` }}>
                        <span style={{ fontWeight: 600, color: ink }}>{fmtHour(e.start)}</span><span>{e.title}</span>
                      </div>
                    );
                  })}
                  {i === 0 && <div className="now-line" style={{ top: (14.75 - 8) * HOUR }} aria-label="Now" />}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {tab === d.sheetName && (
        <section aria-label={d.sheetName} className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head">
            <div className="inline"><Icon name="sheets" color="var(--accent)" /><h2 className="h2">{d.sheetName}</h2><span className="tiny muted">Updated by {member.name} 1 min ago</span></div>
            <div className="inline">
              {d.sheetColumns.includes('Stage') && <Chips small label="Filter by stage" options={['All', 'New', 'Contacted', 'Replied', 'Meeting booked']} value={stage} onChange={setStage} />}
              <button type="button" className="btn btn-sm">Export</button>
              <button type="button" className="btn btn-sm btn-primary">+ Add row</button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="sheet" style={{ minWidth: 900 }}>
              <thead>
                <tr><th className="rownum" />{d.sheetColumns.map((_, i) => <th key={i} style={{ textAlign: 'center', color: 'var(--muted)', fontWeight: 500 }}>{String.fromCharCode(65 + i)}</th>)}</tr>
                <tr><th className="rownum">1</th>{d.sheetColumns.map((c) => <th key={c} style={{ background: 'var(--surface)' }}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <th scope="row" className="rownum">{i + 2}</th>
                    {r.map((cell, j) => (
                      <td key={j}>{d.sheetColumns[j] === 'Stage' ? <span className={`pill tone-${STAGE[cell] || 'gray'}`}>{cell}</span> : cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'Analytics' && <Analytics />}

      {tab === 'Sheets & files' && (
        <div className="grid-auto" style={{ '--min': '260px', gap: 16 }}>
          {d.files.map((f) => (
            <button key={f.name} type="button" className="card stack" style={{ padding: 18, textAlign: 'left', cursor: 'pointer', '--gap': '12px' }}
              onClick={() => f.name === d.sheetName && setTab(d.sheetName)}>
              <span aria-hidden="true" className={`avatar ${f.type === 'XLS' ? 'tone-accent' : 'tone-blue'}`} style={{ width: 40, height: 40, fontSize: 12, fontFamily: 'var(--font)' }}>{f.type}</span>
              <span className="h3">{f.name}</span>
              <span className="small muted" style={{ lineHeight: 1.45 }}>{f.desc}</span>
              <span className="tiny muted">{f.updated}</span>
            </button>
          ))}
        </div>
      )}

      {tab === 'Activity' && (
        <section aria-label="Activity" className="card card-pad stack" style={{ '--gap': '4px' }}>
          {d.activity.length === 0 && <span className="muted">No activity yet today.</span>}
          {d.activity.map((e, i) => (
            <div key={i} className="inline" style={{ gap: 16, padding: '12px 0', borderBottom: '1px solid var(--border-soft)', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <span className="small muted" style={{ flex: '0 0 72px' }}>{e.time}</span>
              <div className="stack" style={{ '--gap': '2px' }}><span>{e.what}</span><span className="tiny muted">{e.where}</span></div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
