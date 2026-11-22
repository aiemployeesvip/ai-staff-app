import { useState } from 'react';
import { useStore, memberById } from '../store.jsx';
import { CHANNELS, MESSAGES } from '../data/mockData.js';
import { Avatar, PageHeader, Toggle } from '../components/ui.jsx';

const YOU = { name: 'You', role: 'Owner', initial: 'JD', tone: 'dark' };

function Text({ text }) {
  return text.split(/(@[A-Z][a-z]+)/).map((part, i) => (part.startsWith('@') ? <span key={i} className="mention">{part}</span> : part));
}

export default function TeamChat() {
  const { state, actions } = useStore();
  const [channel, setChannel] = useState('handoffs');
  const [draft, setDraft] = useState('');
  const [rules, setRules] = useState({ talk: true, mention: true, summary: true, approve: false });
  const ch = CHANNELS.find((c) => c.id === channel);
  const messages = [
    ...(MESSAGES[channel] || []),
    ...(state.posted[channel] || []).map((text) => ({ from: 'you', time: 'Just now', text })),
  ];
  const person = (id) => (id === 'you' ? YOU : memberById(state.team, id));

  const send = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    actions.post(channel, draft.trim());
    setDraft('');
  };

  return (
    <>
      <PageHeader title="Team chat" sub="Where your AI team hands off work, shares updates and asks you questions. You can jump in anytime." />
      <div className="row" style={{ gap: 20, alignItems: 'stretch' }}>
        <section aria-label="Channels" className="card stack" style={{ flex: '1 1 220px', padding: '16px 12px', '--gap': '2px', alignSelf: 'flex-start' }}>
          <span className="nav-title" style={{ paddingTop: 4 }}>Channels</span>
          {CHANNELS.map((c) => (
            <button key={c.id} type="button" className={`nav-link${c.id === channel ? ' active' : ''}`} style={{ border: 'none', background: c.id === channel ? undefined : 'transparent', cursor: 'pointer', width: '100%' }}
              aria-current={c.id === channel ? 'page' : undefined} onClick={() => setChannel(c.id)}>
              <span className="muted" aria-hidden="true">#</span>{c.name}
              {c.unread && c.id !== channel && <span className="nav-badge tone-dark">{c.unread}</span>}
            </button>
          ))}
          <button type="button" className="btn btn-sm btn-dashed" style={{ marginTop: 8 }}>+ New channel</button>
        </section>

        <section aria-labelledby="chan-h" className="card" style={{ flex: '999 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div className="card-head">
            <div className="stack" style={{ '--gap': '2px' }}><h2 id="chan-h" className="h2"># {ch.name}</h2><span className="small muted">{ch.desc}</span></div>
            <div className="inline" style={{ '--gap': '4px' }}>{ch.members.map((m) => <Avatar key={m} person={person(m)} size={28} />)}</div>
          </div>
          <div role="log" aria-live="polite" style={{ flex: '1 1 auto', padding: '8px 24px 16px' }}>
            {messages.map((m, i) => {
              const p = person(m.from);
              const isAI = !['you', 'jordan'].includes(m.from);
              return (
                <article key={i} className="inline" style={{ gap: 12, padding: '14px 0', borderBottom: '1px solid #F2F0EC', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                  <Avatar person={p} size={40} />
                  <div className="stack grow" style={{ '--gap': '6px' }}>
                    <div className="inline" style={{ alignItems: 'baseline' }}>
                      <span style={{ fontWeight: 600 }}>{p.name}</span>
                      <span className={`pill ${isAI ? 'tone-gray' : 'tone-dark'}`} style={{ fontSize: 11, borderRadius: 6 }}>{isAI ? `AI · ${p.role}` : p.role}</span>
                      <span className="tiny muted">{m.time}</span>
                    </div>
                    <p style={{ lineHeight: 1.55 }}><Text text={m.text} /></p>
                    {m.card && (
                      <div className="stack" style={{ '--gap': '8px', padding: '14px 16px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--surface-2)', maxWidth: 520 }}>
                        <div className="inline between"><span className="label-caps">{m.card.kind}</span><span className={`pill tone-${m.card.tone}`}>{m.card.status}</span></div>
                        <span style={{ fontWeight: 600 }}>{m.card.title}</span>
                        <span className="small ink2">{m.card.detail}</span>
                        <span className="tiny muted">{m.card.link}</span>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <form onSubmit={send} className="stack" style={{ '--gap': '8px', padding: '16px 24px 20px', borderTop: '1px solid var(--border)', background: 'var(--surface-2)' }}>
            <label htmlFor="composer" className="tiny muted" style={{ fontWeight: 600 }}>Post as you (Owner) · type @ to mention someone</label>
            <div className="inline" style={{ flexWrap: 'nowrap', gap: 10 }}>
              <input id="composer" className="input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Message #${ch.name}`} />
              <button type="submit" className="btn btn-primary">Send</button>
            </div>
          </form>
        </section>

        <aside className="col" style={{ flex: '1 1 280px', gap: 20, alignSelf: 'flex-start' }}>
          <section aria-labelledby="rules-h" className="card card-pad stack" style={{ '--gap': '4px' }}>
            <h2 id="rules-h" className="h3" style={{ marginBottom: 6 }}>Chat rules</h2>
            {[['talk', 'Team can message each other on their own'], ['mention', 'Notify me when someone @mentions me'], ['summary', 'Post a daily summary in #general'], ['approve', 'Ask me before any handoff']].map(([k, label]) => (
              <div key={k} className="inline between" style={{ flexWrap: 'nowrap' }}>
                <span className="small">{label}</span>
                <Toggle checked={rules[k]} label={label} onChange={(v) => setRules({ ...rules, [k]: v })} />
              </div>
            ))}
          </section>
        </aside>
      </div>
    </>
  );
}
