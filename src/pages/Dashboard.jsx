import { useEffect, useRef, useState } from 'react';
import { allRoles, useStore, memberById, memberTasks, nowLine } from '../store.jsx';
import { AskManagerBox } from '../components/Manager.jsx';
import { Link } from '../router.jsx';
import { ACTIVITY, TONES } from '../data/mockData.js';
import { Avatar, Icon, PageHeader, StatTile, StatusPill } from '../components/ui.jsx';
import { ROLE_TABS } from './Member.jsx';

// How many things wait for you on someone's page (e.g. applicants to review on Hana's).
const waitingOn = (m, state) => (ROLE_TABS[m.roleId] || []).reduce((n, t) => n + (t.info ? 0 : t.count?.(state) || 0), 0);

export default function Dashboard({ route }) {
  const { state } = useStore();
  const { team, approvals, pausedAll } = state;
  const working = pausedAll ? 0 : team.filter((m) => m.status === 'working').length;
  const hireRef = useRef(null);
  const showHire = () => hireRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  useEffect(() => { if (route?.query.get('section') === 'hire') setTimeout(showHire, 50); }, [route?.query.get('section')]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <PageHeader title="Your AI team" sub={`${team.length} team members · ${working} working right now`}>
        <button type="button" className="btn btn-primary" onClick={showHire}><Icon name="plus" size={16} strokeWidth={2.5} />Hire an AI employee</button>
      </PageHeader>

      <AskManagerBox />

      <section aria-label="Today at a glance" className="grid-auto" style={{ '--min': '200px', gap: 16 }}>
        <StatTile label="Tasks done today" value="186" note="Across all roles" />
        <StatTile label="Hours saved this week" value="41" note="Estimated" />
        <StatTile label="Waiting on you" value={approvals.length} note="Approvals pending" />
        <StatTile label="Handed to a human" value="3" note="Escalations today" />
      </section>

      <div className="row">
        <section aria-labelledby="team-h" className="card" style={{ flex: '2 1 560px', minWidth: 0, overflow: 'hidden' }}>
          <div className="card-head"><h2 id="team-h" className="h2">Team members</h2><span className="small muted">Click anyone to open their workspace</span></div>
          {team.map((m) => (
            <Link key={m.id} to="member" param={m.id} className="card-row" style={{ color: 'inherit', textDecoration: 'none' }}>
              <Avatar person={m} />
              <div className="stack grow" style={{ '--gap': '2px', flex: '1 1 160px' }}>
                <span className="h3">{m.name}</span>
                <span className="small muted">{m.role}</span>
              </div>
              <div className="stack" style={{ '--gap': '3px', flex: '2 1 260px', minWidth: 0 }}>
                <span className="small">{nowLine(m, state.tasks, pausedAll)}</span>
                <span className="tiny muted">{m.today} · {memberTasks(state.tasks, m.id).queued.length} up next</span>
              </div>
              {waitingOn(m, state) > 0 && <span className="pill tone-warn">{waitingOn(m, state)} need you</span>}
              <StatusPill status={m.status} pausedAll={pausedAll} />
            </Link>
          ))}
        </section>

        <div className="col" style={{ flex: '1 1 320px' }}>
          <section aria-labelledby="appr-h" className="card card-pad stack">
            <h2 id="appr-h" className="h2">Needs your OK</h2>
            {approvals.length === 0 && <span className="small muted">You’re all caught up.</span>}
            {approvals.slice(0, 3).map((a) => (
              <div key={a.id} className="stack" style={{ '--gap': '4px', padding: '12px 14px', borderRadius: 10, background: 'var(--warn-soft)', border: '1px solid var(--border)' }}>
                <span className="tiny" style={{ fontWeight: 600, color: 'var(--warn-ink)' }}>{memberById(team, a.memberId)?.name} · {a.kind}</span>
                <span>{a.title}</span>
              </div>
            ))}
          </section>

          <section id="activity" aria-labelledby="act-h" className="card card-pad stack" style={{ '--gap': '16px' }}>
            <h2 id="act-h" className="h2">Live activity</h2>
            {ACTIVITY.map((e, i) => (
              <div key={i} className="inline" style={{ alignItems: 'flex-start', gap: 12, flexWrap: 'nowrap' }}>
                <span className="tiny muted" style={{ flex: '0 0 56px', paddingTop: 2 }}>{e.time}</span>
                <div className="stack" style={{ '--gap': '2px' }}>
                  <span className="small" style={{ fontWeight: 600 }}>{memberById(team, e.memberId)?.name}</span>
                  <span className="small ink2">{e.what}</span>
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>

      <HireSection innerRef={hireRef} team={team} roles={allRoles(state)} />
    </>
  );
}

// Hiring AI employees happens right here (there's no separate "Hire a role" page any more).
function HireSection({ innerRef, team, roles }) {
  const [picked, setPicked] = useState(null);
  const open = roles.filter((r) => !team.some((m) => m.roleId === r.id));
  return (
    <section ref={innerRef} id="hire" aria-labelledby="hire-h" className="stack" style={{ '--gap': '14px', scrollMarginTop: 24 }}>
      <div className="stack" style={{ '--gap': '4px' }}>
        <h2 id="hire-h" className="h2">Hire an AI employee</h2>
        <span className="small muted">{open.length ? `${open.length} role${open.length > 1 ? 's' : ''} you haven’t hired yet.` : `All ${roles.length} roles are on your team.`}</span>
        {team.some((m) => m.roleId === 'manager') && (
          <Link to="member" param={team.find((m) => m.roleId === 'manager').id} query={{ tab: 'Create a role' }} className="small" style={{ fontWeight: 600 }}>
            Need something that isn’t here? Describe a new role →
          </Link>
        )}
      </div>
      <div className="grid-auto" style={{ '--min': '260px', gap: 14 }}>
        {roles.map((r) => {
          const t = TONES[r.tone] || TONES.gray;
          const member = team.find((m) => m.roleId === r.id);
          return (
            <article key={r.id} className="card stack" style={{ padding: 18, '--gap': '10px' }}>
              <div className="inline" style={{ gap: 12, flexWrap: 'nowrap' }}>
                <span aria-hidden="true" className="avatar" style={{ width: 40, height: 40, background: t.bg, color: t.ink, fontSize: 16 }}>{r.initial}</span>
                <div className="stack grow" style={{ '--gap': '2px' }}><span className="h3">{r.name}</span><span className="tiny muted">{r.group}</span></div>
              </div>
              <span className="small ink2" style={{ lineHeight: 1.45, flex: 1 }}>{r.blurb}</span>
              {member
                ? <Link to="member" param={member.id} className="btn btn-sm">On your team: {member.name} →</Link>
                : picked === r.id
                  ? <span className="small" style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--accent-soft)', color: 'var(--accent-ink)', fontWeight: 600 }}>Hiring flow goes here: name the role, then connect its apps.</span>
                  : <button type="button" className="btn btn-sm btn-primary" onClick={() => setPicked(r.id)}>Hire a {r.name}</button>}
            </article>
          );
        })}
      </div>
    </section>
  );
}
