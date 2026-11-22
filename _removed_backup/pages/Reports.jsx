import { useState } from 'react';
import { useStore, memberById } from '../store.jsx';
import { Link } from '../router.jsx';
import { DAILY_TASKS, MISTAKES, REVIEWS } from '../data/mockData.js';
import { Icon, PageHeader, StatTile } from '../components/ui.jsx';

const MAX = 300;

export default function Reports() {
  const { state } = useStore();
  const [range, setRange] = useState('2 weeks');
  const [hover, setHover] = useState(-1);
  const [ratings, setRatings] = useState(Object.fromEntries(REVIEWS.map((r) => [r.memberId, r.rating])));
  const total = DAILY_TASKS.reduce((s, [, v]) => s + v, 0);
  const maxHours = Math.max(...state.team.map((m) => m.hours));

  return (
    <>
      <PageHeader title="Reports" sub="What your AI team got done, what it saved you, and how well each member is doing.">
        <div role="group" aria-label="Time range" className="seg">
          {['This week', '2 weeks', 'This month'].map((r) => <button key={r} type="button" aria-pressed={r === range} onClick={() => setRange(r)}>{r}</button>)}
        </div>
        <button type="button" className="btn">Email me this weekly</button>
      </PageHeader>

      <section aria-label="Headline numbers" className="grid-auto" style={{ '--min': '190px', gap: 16 }}>
        <StatTile label="Hours saved" value="103" note="About 2.5 full-time weeks" />
        <StatTile label="Tasks completed" value={total.toLocaleString()} note="Across 5 team members" />
        <StatTile label="Done without a human" value="87%" note="The rest were handed off or approved" />
        <StatTile label="Avg. response time" value="8 sec" note="Calls, chats and emails" />
        <StatTile label="Meetings booked" value="19" note="Revenue influenced: [$AMOUNT]" />
      </section>

      <div className="row" style={{ alignItems: 'stretch' }}>
        <section aria-labelledby="daily-h" className="card card-pad stack" style={{ flex: '3 1 560px', minWidth: 0, '--gap': '16px' }}>
          <div className="inline between" style={{ alignItems: 'baseline' }}>
            <h2 id="daily-h" className="h2">Tasks completed per day</h2>
            <span className="small ink2">{hover >= 0 ? `${DAILY_TASKS[hover][0]}: ${DAILY_TASKS[hover][1]} tasks` : 'Hover a bar for details'}</span>
          </div>
          <div className="inline" style={{ flexWrap: 'nowrap', gap: 10, alignItems: 'stretch' }}>
            <div aria-hidden="true" className="stack tiny muted" style={{ justifyContent: 'space-between', height: 220, width: 28, paddingBottom: 22, textAlign: 'right' }}>
              <span>300</span><span>200</span><span>100</span><span>0</span>
            </div>
            <div role="img" aria-label={`Bar chart of tasks per day, ${DAILY_TASKS[0][0]} to ${DAILY_TASKS.at(-1)[0]}. Total ${total}.`} className="grow stack" style={{ '--gap': '6px' }}>
              <div style={{ height: 198, display: 'flex', alignItems: 'flex-end', gap: 2, borderBottom: '1px solid #C9C5BC',
                background: 'repeating-linear-gradient(to top, transparent 0, transparent 65px, #F0EEE9 65px, #F0EEE9 66px)' }}>
                {DAILY_TASKS.map(([day, v], i) => (
                  <div key={day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)}
                    style={{ flex: '1 1 0', height: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                    <div style={{ width: '70%', maxWidth: 28, height: `${(v / MAX) * 100}%`, borderRadius: '4px 4px 0 0', background: hover === i ? 'var(--accent-ink)' : 'var(--accent)' }} />
                  </div>
                ))}
              </div>
              <div aria-hidden="true" style={{ display: 'flex', gap: 2 }}>
                {DAILY_TASKS.map(([day]) => <span key={day} className="tiny muted" style={{ flex: '1 1 0', textAlign: 'center' }}>{day.split(' ')[1]}</span>)}
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="by-h" className="card card-pad stack" style={{ flex: '2 1 360px', '--gap': '14px' }}>
          <h2 id="by-h" className="h2">Hours saved by team member</h2>
          {state.team.map((m) => (
            <div key={m.id} className="stack" style={{ '--gap': '6px' }}>
              <div className="inline between"><span style={{ fontWeight: 500 }}>{m.name}</span><strong>{m.hours} hrs</strong></div>
              <div aria-hidden="true" style={{ height: 10, borderRadius: 999, background: 'var(--surface-2)', overflow: 'hidden' }}>
                <div style={{ width: `${(m.hours / maxHours) * 100}%`, height: '100%', background: 'var(--accent)', borderRadius: '0 4px 4px 0' }} />
              </div>
            </div>
          ))}
          <span className="tiny muted">Estimated from the time a person would take for the same tasks.</span>
        </section>
      </div>

      <section aria-labelledby="rev-h" className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head"><div className="stack" style={{ '--gap': '2px' }}><h2 id="rev-h" className="h2">Performance reviews</h2><span className="small muted">How each team member is doing, and whether it’s improving</span></div></div>
        <div className="table-wrap">
          <table style={{ minWidth: 900 }}>
            <thead><tr><th>Team member</th><th style={{ textAlign: 'right' }}>Tasks</th><th style={{ textAlign: 'right' }}>Done without help</th><th style={{ textAlign: 'right' }}>Flagged mistakes</th><th>Your rating</th><th>Trend</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {REVIEWS.map((r) => {
                const m = memberById(state.team, r.memberId);
                return (
                  <tr key={r.memberId}>
                    <th scope="row" style={{ background: 'none', fontWeight: 600 }}>{m.name} <span className="muted" style={{ fontWeight: 400 }}>· {m.role}</span></th>
                    <td style={{ textAlign: 'right' }}>{r.tasks}</td>
                    <td style={{ textAlign: 'right' }}>{r.auto}</td>
                    <td style={{ textAlign: 'right' }}>{r.mistakes}</td>
                    <td>
                      <div role="group" aria-label={`Rate ${m.name}`} className="inline" style={{ '--gap': '2px', flexWrap: 'nowrap' }}>
                        {[1, 2, 3, 4, 5].map((n) => {
                          const on = n <= ratings[r.memberId];
                          return (
                            <button key={n} type="button" aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={n === ratings[r.memberId]}
                              onClick={() => setRatings({ ...ratings, [r.memberId]: n })}
                              style={{ width: 32, height: 32, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' }}>
                              <Icon name="star" size={20} strokeWidth={1.8} fill={on ? '#B45309' : 'none'} color={on ? '#B45309' : '#8A8F98'} />
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td><span className="small" style={{ fontWeight: 600, color: r.trend === 'Needs attention' ? 'var(--danger-ink)' : r.trend === 'Improving' ? 'var(--accent-ink)' : 'var(--ink-2)' }}>{r.trend}</span></td>
                    <td style={{ textAlign: 'right' }}><Link to="member" param={m.id} className="small" style={{ fontWeight: 600 }}>Open</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="mis-h" className="card card-pad stack">
        <h2 id="mis-h" className="h2">Recent mistakes and what changed</h2>
        {MISTAKES.map((m) => (
          <div key={m.what} className="soft-box inline between" style={{ padding: '14px 16px', alignItems: 'flex-start' }}>
            <div className="stack" style={{ flex: '1 1 380px', '--gap': '4px' }}>
              <span className="tiny muted" style={{ fontWeight: 600 }}>{m.who} · {m.when} · flagged by {m.by}</span>
              <span style={{ fontWeight: 600 }}>{m.what}</span>
              <span className="small ink2">Fix: {m.fix}</span>
            </div>
            <span className="pill tone-accent"><Icon name="check" size={12} strokeWidth={3} />Rule added</span>
          </div>
        ))}
      </section>
    </>
  );
}
