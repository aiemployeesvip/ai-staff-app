import { useState } from 'react';
import { useStore, memberById } from '../store.jsx';
import { href } from '../router.jsx';
import { ALL_FILES, HUMANS, TEAM_DAY, TONES } from '../data/mockData.js';
import { Avatar, PageHeader, Tabs, fmtHour } from '../components/ui.jsx';

const HOUR = 54;

export default function Workspace({ route, calendarOnly = false }) {
  const { state } = useStore();
  const tab = calendarOnly ? 'Calendar' : (route?.query.get('tab') || 'Calendar');
  const setTab = (t) => { window.location.hash = href('workspace', null, { tab: t }); };
  const [hidden, setHidden] = useState({});
  const people = [...state.team, ...HUMANS];
  const shown = people.filter((p) => !hidden[p.id]);

  return (
    <>
      {calendarOnly
        ? <PageHeader title="Calendar" sub="Everyone’s day, people and AI together." />
        : <><PageHeader title="Team workspace" sub="Everyone’s calendar and files in one place, people and AI together." />
          <Tabs label="Workspace" tabs={['Calendar', 'Sheets & files']} value={tab} onChange={setTab} /></>}

      <div role="group" aria-label="Show team members" className="inline">
        <span className="small muted" style={{ fontWeight: 600 }}>Show:</span>
        {people.map((p) => (
          <button key={p.id} type="button" className="chip chip-sm" aria-pressed={!hidden[p.id]}
            style={!hidden[p.id] ? { background: 'var(--surface)', color: 'var(--ink)', borderColor: 'var(--ink)' } : { color: 'var(--muted)', background: 'var(--bg)' }}
            onClick={() => setHidden({ ...hidden, [p.id]: !hidden[p.id] })}>
            <span aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: TONES[p.tone].dot, marginRight: 8 }} />{p.name}
          </button>
        ))}
      </div>

      {(calendarOnly || tab === 'Calendar') && (
        <section aria-label="Team calendar, Monday Nov 9" className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head"><h2 className="h2">Monday, Nov 9</h2></div>
          <div className="table-wrap">
            <div style={{ minWidth: 860, display: 'flex' }}>
              <div style={{ flex: '0 0 64px', borderRight: '1px solid var(--border-soft)' }}>
                <div style={{ height: 52, borderBottom: '1px solid var(--border)' }} />
                <div style={{ position: 'relative', height: 10 * HOUR }}>
                  {Array.from({ length: 10 }, (_, h) => <span key={h} className="tiny muted" style={{ position: 'absolute', right: 8, top: h * HOUR + 2 }}>{fmtHour(h + 8)}</span>)}
                </div>
              </div>
              {shown.map((p) => {
                const t = TONES[p.tone];
                return (
                  <div key={p.id} style={{ flex: '1 1 0', minWidth: 130, borderRight: '1px solid var(--border-soft)' }}>
                    <div className="inline" style={{ height: 52, padding: '8px 10px', borderBottom: '1px solid var(--border)', flexWrap: 'nowrap' }}>
                      <Avatar person={p} size={28} />
                      <div className="stack" style={{ '--gap': '0px' }}><span className="small" style={{ fontWeight: 600 }}>{p.name}</span><span className="tiny muted">{p.role}</span></div>
                    </div>
                    <div className="calendar-col" style={{ height: 10 * HOUR, '--hour': HOUR + 'px' }}>
                      {(TEAM_DAY[p.id] || []).map(([s, e, title], i) => (
                        <div key={i} className="cal-event" style={{ top: (s - 8) * HOUR, height: (e - s) * HOUR - 2, background: p.tone === 'dark' ? 'var(--gray-soft)' : t.bg, borderLeft: `4px solid ${t.dot}` }}>
                          <span style={{ fontWeight: 600, color: 'var(--ink-2)', fontSize: 11 }}>{fmtHour(s)}</span><span>{title}</span>
                        </div>
                      ))}
                      <div className="now-line" style={{ top: (14.75 - 8) * HOUR }} aria-hidden="true" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {!calendarOnly && tab === 'Sheets & files' && (
        <section aria-label="All sheets and files" className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head">
            <label htmlFor="f-search" className="sr-only">Search files</label>
            <input id="f-search" type="search" className="input" placeholder="Search all sheets and files" style={{ maxWidth: 320 }} />
            <div className="inline"><button type="button" className="btn btn-sm">Upload</button><button type="button" className="btn btn-sm btn-primary">+ New sheet</button></div>
          </div>
          <div className="table-wrap">
            <table style={{ minWidth: 760 }}>
              <thead><tr><th>Name</th><th>Kept by</th><th>Type</th><th>Shared with</th><th>Last updated</th></tr></thead>
              <tbody>
                {ALL_FILES.filter((f) => !hidden[f[1]]).map(([name, owner, kind, shared, updated]) => {
                  const p = memberById(state.team, owner);
                  return (
                    <tr key={name}>
                      <td style={{ fontWeight: 600 }}>{name}</td>
                      <td><span className="inline" style={{ '--gap': '6px' }}><span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 3, background: TONES[p.tone].dot }} />{p.name} ({p.role})</span></td>
                      <td className="ink2">{kind}</td>
                      <td className="ink2">{shared}</td>
                      <td className="muted">{updated}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
