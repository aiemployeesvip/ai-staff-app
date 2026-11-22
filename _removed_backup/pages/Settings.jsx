import { useState } from 'react';
import { useStore } from '../store.jsx';
import { GUARDRAILS, LIMITS, LOCATIONS, PEOPLE } from '../data/mockData.js';
import { PageHeader, Tabs, Toggle } from '../components/ui.jsx';

const TABS = ['People & permissions', 'Guardrails', 'Limits', 'Locations', 'Billing & plan', 'Emergency stop'];
const ACCESS = { Owner: 'dark', Manager: 'blue', Staff: 'gray' };
const PERMS = [
  ['See the team dashboard and chat', 1, 1, 1], ['Approve requests', 1, 1, 0], ['Change duties and settings', 1, 1, 0],
  ['Hire or remove roles', 1, 0, 0], ['See billing and invoices', 1, 0, 0], ['Pause the entire team', 1, 1, 0],
];
const USAGE = [['Phone minutes', 1840, 3000], ['Emails sent', 4210, 10000], ['Chat conversations', 960, 1000], ['Knowledge storage (MB)', 120, 1000]];

export default function Settings({ route }) {
  const { state, actions } = useStore();
  const [tab, setTab] = useState(TABS.includes(route.query.get('tab')) ? route.query.get('tab') : TABS[0]);
  const [guards, setGuards] = useState(GUARDRAILS);
  const [limits, setLimits] = useState(Object.fromEntries(LIMITS.map((l) => [l.id, l.val])));
  const [newRule, setNewRule] = useState('');
  const paused = state.pausedAll;

  return (
    <>
      <PageHeader title="Settings" sub="People, rules and limits for your whole AI team." />
      <Tabs label="Settings sections" tabs={TABS} value={tab} onChange={setTab} />

      {tab === 'People & permissions' && (
        <>
          <section aria-labelledby="people-h" className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head"><div className="stack" style={{ '--gap': '2px' }}><h2 id="people-h" className="h2">People</h2><span className="small muted">Humans who can see and manage your AI team</span></div><button type="button" className="btn btn-primary">+ Invite someone</button></div>
            <div className="table-wrap">
              <table style={{ minWidth: 760 }}>
                <thead><tr><th>Name</th><th>Access</th><th>Locations</th><th>Gets approvals for</th><th>Last active</th></tr></thead>
                <tbody>{PEOPLE.map((p) => (
                  <tr key={p.name}>
                    <td><div className="stack" style={{ '--gap': '2px' }}><strong>{p.name}</strong><span className="tiny muted">{p.email}</span></div></td>
                    <td><span className={`pill tone-${ACCESS[p.access]}`}>{p.access}</span></td>
                    <td className="ink2">{p.locs}</td><td className="ink2">{p.approves}</td><td className="muted">{p.last}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>
          <section aria-labelledby="perm-h" className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head"><h2 id="perm-h" className="h2">What each access level can do</h2></div>
            <div className="table-wrap">
              <table style={{ minWidth: 600 }}>
                <thead><tr><th>Permission</th><th style={{ textAlign: 'center' }}>Owner</th><th style={{ textAlign: 'center' }}>Manager</th><th style={{ textAlign: 'center' }}>Staff</th></tr></thead>
                <tbody>{PERMS.map(([name, ...cols]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    {cols.map((c, i) => <td key={i} style={{ textAlign: 'center', fontWeight: 600, color: c ? 'var(--accent-ink)' : '#8A8F98' }}>{c ? '✓' : '—'}<span className="sr-only">{c ? 'Allowed' : 'Not allowed'}</span></td>)}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === 'Guardrails' && (
        <section aria-labelledby="guard-h" className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
            <h2 id="guard-h" className="h2">Your team will never…</h2>
            <span className="small muted">Rules every AI employee follows, whatever their duties say. If a conversation goes near one, they hand off to a human.</span>
          </div>
          {guards.map((g, i) => (
            <div key={g.text} className="card-row">
              <Toggle checked={g.on} label={g.text} onChange={(v) => setGuards(guards.map((x, j) => (j === i ? { ...x, on: v } : x)))} />
              <span className="grow" style={{ flex: '1 1 300px', fontWeight: 500 }}>{g.text}</span>
              <span className="tiny muted">{g.scope}</span>
            </div>
          ))}
          <form className="inline" style={{ padding: '16px 24px', gap: 10 }}
            onSubmit={(e) => { e.preventDefault(); if (newRule.trim()) { setGuards([...guards, { text: newRule.trim(), scope: 'All roles', on: true }]); setNewRule(''); } }}>
            <label htmlFor="new-guard" className="sr-only">New rule</label>
            <input id="new-guard" className="input" style={{ flex: '1 1 320px', width: 'auto' }} value={newRule} onChange={(e) => setNewRule(e.target.value)} placeholder="Add a rule, e.g. Never discuss a competitor by name" />
            <button type="submit" className="btn btn-primary">Add rule</button>
          </form>
        </section>
      )}

      {tab === 'Limits' && (
        <section aria-labelledby="lim-h" className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
            <h2 id="lim-h" className="h2">Spending and action limits</h2>
            <span className="small muted">Anything over a limit goes to Approvals instead of happening on its own.</span>
          </div>
          {LIMITS.map((l) => (
            <div key={l.id} className="card-row between">
              <div className="stack" style={{ flex: '1 1 320px', '--gap': '2px' }}><label htmlFor={`lim-${l.id}`} style={{ fontWeight: 600 }}>{l.name}</label><span className="small muted">{l.desc}</span></div>
              <div className="inline">
                <span className="ink2">{l.pre}</span>
                <input id={`lim-${l.id}`} className="input" style={{ width: 96, textAlign: 'right' }} value={limits[l.id]} onChange={(e) => setLimits({ ...limits, [l.id]: e.target.value })} />
                <span className="ink2">{l.post}</span>
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === 'Locations' && (
        <div className="grid-auto" style={{ '--min': '340px' }}>
          {LOCATIONS.map((lo) => (
            <section key={lo.id} className="card stack" style={{ padding: 22, '--gap': '14px' }}>
              <div className="inline between" style={{ alignItems: 'flex-start' }}>
                <div className="stack" style={{ '--gap': '2px' }}><h2 className="h2">{lo.name}</h2><span className="small muted">{lo.addr}</span></div>
                <span className="pill tone-accent">Active</span>
              </div>
              <div className="inline between"><span className="muted">Phone line</span><strong>{lo.phone}</strong></div>
              <div className="inline between"><span className="muted">Hours</span><strong>{lo.hours}</strong></div>
              <div className="stack" style={{ '--gap': '4px' }}><span className="small muted">AI team here</span><span>{lo.team}</span></div>
              <button type="button" className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>Edit location</button>
            </section>
          ))}
          <button type="button" className="btn btn-dashed" style={{ minHeight: 200, borderRadius: 16, borderWidth: 2 }}>+ Add a location</button>
        </div>
      )}

      {tab === 'Billing & plan' && (
        <div className="row">
          <section aria-labelledby="plan-h" className="card stack" style={{ flex: '1 1 340px', padding: 24, '--gap': '14px' }}>
            <span className="label-caps">Current plan</span>
            <h2 id="plan-h" style={{ font: '600 26px var(--display)' }}>[Plan name]</h2>
            <span style={{ fontSize: 15 }}>[PRICE] per role / month · {state.team.length} roles</span>
            <span className="small muted">Renews Dec 1 · card ending [0000]</span>
            <div className="inline"><button type="button" className="btn btn-primary">Change plan</button><button type="button" className="btn">Update payment</button></div>
          </section>
          <section aria-labelledby="use-h" className="card stack" style={{ flex: '2 1 480px', padding: 24, '--gap': '16px' }}>
            <h2 id="use-h" className="h2">Usage this month</h2>
            {USAGE.map(([n, u, c]) => {
              const pct = Math.round((u / c) * 100);
              return (
                <div key={n} className="stack" style={{ '--gap': '6px' }}>
                  <div className="inline between"><span>{n}</span><span className="ink2">{u.toLocaleString()} of {c.toLocaleString()}</span></div>
                  <div role="progressbar" aria-label={n} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} style={{ height: 8, borderRadius: 999, background: 'var(--gray-soft)', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: pct > 90 ? '#B45309' : 'var(--accent)' }} />
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {tab === 'Emergency stop' && (
        <section aria-labelledby="stop-h" className="inline between" style={{ background: paused ? 'var(--danger-soft)' : '#fff', border: `2px solid ${paused ? 'var(--danger)' : '#E9B8B3'}`, borderRadius: 18, padding: 32, gap: 24 }}>
          <div className="stack" style={{ flex: '1 1 360px', '--gap': '8px' }}>
            <h2 id="stop-h" style={{ font: '600 26px var(--display)' }}>{paused ? 'Your entire AI team is paused' : 'Pause your entire AI team'}</h2>
            <p className="ink2" style={{ fontSize: 15, lineHeight: 1.55 }}>
              {paused ? 'Nobody is answering calls, chats or emails. Calls go to your backup number and scheduled messages are held.'
                : 'One click stops every AI employee at every location. Nothing is deleted, and you can resume anytime.'}
            </p>
          </div>
          <button type="button" className={`btn ${paused ? 'btn-primary' : 'btn-danger'}`} style={{ minHeight: 56, padding: '0 28px', fontSize: 16 }} onClick={() => actions.setPauseAll(!paused)}>
            {paused ? 'Resume everyone' : 'Pause everyone now'}
          </button>
        </section>
      )}
    </>
  );
}
