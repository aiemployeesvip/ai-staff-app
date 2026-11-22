import { useState } from 'react';
import { useStore, memberById } from '../store.jsx';
import { Icon, PageHeader } from '../components/ui.jsx';

export default function Approvals() {
  const { state, actions } = useStore();
  const items = state.approvals;
  const [selected, setSelected] = useState(items[0]?.id);
  const sel = items.find((a) => a.id === selected) || items[0];
  const who = (a) => memberById(state.team, a.memberId);

  return (
    <>
      <PageHeader title="Approvals" sub="Your AI team waits for your OK on these before acting. Nothing goes out until you approve it." />
      {!sel && (
        <div className="card empty">
          <Icon name="check" size={40} color="var(--accent)" />
          <span className="h2">You’re all caught up</span>
          <span className="muted">New requests will show up here.</span>
        </div>
      )}
      {sel && (
        <div className="row">
          <section aria-label="Pending requests" className="card" style={{ flex: '1 1 340px', minWidth: 0, overflow: 'hidden' }}>
            {items.map((a) => (
              <button key={a.id} type="button" className="list-btn" aria-pressed={a.id === sel.id} onClick={() => setSelected(a.id)}>
                <span className="inline between tiny muted" style={{ width: '100%', fontWeight: 600 }}><span>{who(a)?.name} · {who(a)?.role}</span><span>{a.time}</span></span>
                <span style={{ fontWeight: 600 }}>{a.title}</span>
                <span className="pill tone-warn">{a.kind}</span>
              </button>
            ))}
          </section>
          <section aria-labelledby="detail-h" className="card stack" style={{ flex: '2 1 520px', minWidth: 0, padding: 28, '--gap': '20px' }}>
            <div className="stack" style={{ '--gap': '6px' }}>
              <span className="small muted" style={{ fontWeight: 600 }}>{who(sel)?.name} · {sel.time}</span>
              <h2 id="detail-h" style={{ font: '600 24px var(--display)' }}>{sel.title}</h2>
            </div>
            <div className="soft-box stack" style={{ '--gap': '6px', padding: 16 }}>
              <span className="label-caps">Why it’s asking</span>
              <span style={{ lineHeight: 1.5 }}>{sel.why}</span>
            </div>
            <div className="stack" style={{ '--gap': '8px' }}>
              <span className="label-caps">What it will send</span>
              <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 18, lineHeight: 1.6, whiteSpace: 'pre-line' }}>{sel.draft}</div>
            </div>
            <div className="inline" style={{ gap: 12 }}>
              <button type="button" className="btn btn-primary" onClick={() => actions.decide(sel.id, 'approve')}>Approve &amp; send</button>
              <button type="button" className="btn">Edit first</button>
              <button type="button" className="btn btn-text-danger" onClick={() => actions.decide(sel.id, 'decline')}>Decline</button>
            </div>
            <label className="inline small ink2" style={{ minHeight: 44, gap: 10 }}>
              <input type="checkbox" style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />
              Let {who(sel)?.name} do this on their own next time
            </label>
          </section>
        </div>
      )}
    </>
  );
}
