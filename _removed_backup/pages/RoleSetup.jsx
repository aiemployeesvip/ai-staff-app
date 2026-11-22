import { useState } from 'react';
import { useStore, memberById } from '../store.jsx';
import { Link } from '../router.jsx';
import { DUTIES, DUTY_IDEAS } from '../data/mockData.js';
import { AutoAsk, Avatar, Chips, Icon, Toggle } from '../components/ui.jsx';

const WHEN = { ask: 'When someone asks for it', schedule: 'On a schedule', event: 'When something happens in an app', manual: 'Only when I tell it to' };
const TOOLS = ['Phone line', 'Google Calendar', 'Website chat', 'Email'];
const EMPTY_DRAFT = { name: '', steps: '', when: 'ask', ask: true, tools: { 'Phone line': true, 'Google Calendar': true } };

export default function RoleSetup({ route }) {
  const { state, actions } = useStore();
  const id = route.param || 'ava';
  const member = memberById(state.team, id) || state.team[0];
  const duties = state.duties[member.id] || DUTIES[member.id] || DUTIES.ava;
  const [tone, setTone] = useState('Warm');
  const [formOpen, setFormOpen] = useState(true);
  const [draft, setDraft] = useState(EMPTY_DRAFT);

  const update = (dutyId, patch) => actions.setDuties(member.id, duties.map((d) => (d.id === dutyId ? { ...d, ...patch } : d)));
  const addDuty = (e) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    const tools = Object.keys(draft.tools).filter((k) => draft.tools[k]);
    const duty = { id: 'custom-' + Date.now(), name: draft.name.trim(), steps: draft.steps, custom: true, on: true, ask: draft.ask,
      desc: WHEN[draft.when] + (tools.length ? ' · Uses ' + tools.join(', ') : '') };
    actions.setDuties(member.id, [...duties, duty]);
    setDraft(EMPTY_DRAFT);
    setFormOpen(false);
  };
  const working = member.status === 'working';

  return (
    <>
      <Link to="member" param={member.id} className="small" style={{ fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }}>
        <Icon name="back" size={16} strokeWidth={2.5} />Back to {member.name}’s workspace</Link>

      <header className="card inline between" style={{ padding: 24, gap: 20 }}>
        <div className="inline" style={{ gap: 16 }}>
          <Avatar person={member} size={64} />
          <div className="stack" style={{ '--gap': '4px' }}>
            <h1 style={{ font: '600 28px var(--display)' }}>{member.name}</h1>
            <span className="muted">{member.role} · duties &amp; settings</span>
          </div>
        </div>
        <div className="inline" style={{ gap: 16 }}>
          <span className="inline" style={{ gap: 4 }}>
            <Toggle checked={working} label={`${member.name} is working`} onChange={(v) => actions.setMemberStatus(member.id, v ? 'working' : 'paused')} />
            <span style={{ fontWeight: 600 }}>{working ? 'Working' : 'Paused'}</span>
          </span>
        </div>
      </header>

      <div className="row">
        <div className="col" style={{ flex: '2 1 560px' }}>
          <section aria-labelledby="duties-h" className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
              <h2 id="duties-h" className="h2">Duties</h2>
              <p className="small muted">Turn duties on or off, and choose whether {member.name} does each one on their own or asks you first.</p>
            </div>
            {duties.map((d) => (
              <div key={d.id} className="card-row">
                <Toggle checked={d.on} label={d.name} onChange={(v) => update(d.id, { on: v })} />
                <div className="stack grow" style={{ '--gap': '2px', flex: '1 1 220px' }}>
                  <span className="inline" style={{ fontWeight: 600, color: d.on ? 'var(--ink)' : 'var(--muted)' }}>
                    {d.name}{d.custom && <span className="pill tone-purple" style={{ fontSize: 11 }}>Custom</span>}
                  </span>
                  <span className="small muted">{d.desc}</span>
                </div>
                <AutoAsk ask={d.ask} label={`${d.name} permission`} onChange={(v) => update(d.id, { ask: v })} />
              </div>
            ))}

            <div style={{ padding: '20px 24px 24px', background: 'var(--surface-2)' }}>
              {!formOpen && (
                <button type="button" className="btn btn-dashed" onClick={() => setFormOpen(true)}><Icon name="plus" size={16} strokeWidth={2.5} />Add a custom duty</button>
              )}
              {formOpen && (
                <form onSubmit={addDuty} aria-labelledby="custom-h" className="card stack" style={{ padding: 20, '--gap': '18px' }}>
                  <div className="stack" style={{ '--gap': '4px' }}>
                    <h3 id="custom-h" className="h3">Add a custom duty</h3>
                    <p className="small muted">Teach {member.name} something specific to your business, in plain words. New duties start on “Ask me first” until you trust them.</p>
                  </div>
                  <div className="stack" style={{ '--gap': '8px' }}>
                    <span className="label-caps">Start from an idea</span>
                    <div className="inline">
                      {DUTY_IDEAS.map((i) => (
                        <button key={i.name} type="button" className="chip chip-sm" style={{ fontWeight: 500 }}
                          onClick={() => setDraft({ ...draft, name: i.name, steps: i.steps, when: i.when })}>{i.name}</button>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="duty-name">Duty name</label>
                    <input id="duty-name" className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Confirm appointments the day before" />
                  </div>
                  <div className="field">
                    <label htmlFor="duty-steps">What should {member.name} do?</label>
                    <textarea id="duty-steps" rows={4} className="textarea" value={draft.steps} onChange={(e) => setDraft({ ...draft, steps: e.target.value })}
                      placeholder="Describe it like you would to a new employee." />
                  </div>
                  <div className="inline" style={{ gap: 16, alignItems: 'flex-start' }}>
                    <div className="field" style={{ flex: '1 1 220px' }}>
                      <label htmlFor="duty-when">When should it happen?</label>
                      <select id="duty-when" className="select" value={draft.when} onChange={(e) => setDraft({ ...draft, when: e.target.value })}>
                        {Object.entries(WHEN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                    </div>
                    <div className="field" style={{ flex: '1 1 220px' }}>
                      <span className="field-label">Permission</span>
                      <AutoAsk ask={draft.ask} label="New duty permission" onChange={(v) => setDraft({ ...draft, ask: v })} />
                    </div>
                  </div>
                  <div className="stack" style={{ '--gap': '8px' }}>
                    <span className="field-label">Apps it can use for this</span>
                    <div className="inline">
                      {TOOLS.map((t) => (
                        <button key={t} type="button" className="chip chip-sm" aria-pressed={!!draft.tools[t]}
                          onClick={() => setDraft({ ...draft, tools: { ...draft.tools, [t]: !draft.tools[t] } })}>{t}</button>
                      ))}
                      <Link to="member" param={member.id} query={{ tab: 'Site tabs' }} className="small" style={{ fontWeight: 600 }}>+ Sign in to another site</Link>
                    </div>
                  </div>
                  <div className="inline" style={{ gap: 12, paddingTop: 12, borderTop: '1px solid var(--border-soft)' }}>
                    <button type="submit" className="btn btn-primary">Add duty</button>
                    <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)}>Cancel</button>
                  </div>
                </form>
              )}
            </div>
          </section>

          <section aria-labelledby="esc-h" className="card card-pad stack" style={{ '--gap': '14px' }}>
            <h2 id="esc-h" className="h2">Hand off to a human when…</h2>
            {[['The caller is upset or asks for a person', 'Office manager'], ['It sounds like an emergency', 'On-call phone'],
              ['A question isn’t in the knowledge base', 'Take a message'], ['Billing disputes or refunds', 'Accountant (Noor)']].map(([a, b]) => (
              <div key={a} className="soft-box inline between"><span>{a}</span><span className="muted">→ {b}</span></div>
            ))}
            <button type="button" className="btn btn-dashed" style={{ alignSelf: 'flex-start' }}>+ Add a rule</button>
          </section>
        </div>

        <div className="col" style={{ flex: '1 1 320px' }}>
          <section aria-labelledby="voice-h" className="card card-pad stack" style={{ '--gap': '16px' }}>
            <h2 id="voice-h" className="h2">Voice &amp; personality</h2>
            <Chips small label="Tone" options={['Warm', 'Professional', 'Brief']} value={tone} onChange={setTone} />
            <div className="field">
              <label htmlFor="greeting">Greeting</label>
              <textarea id="greeting" rows={3} className="textarea" defaultValue={`Thanks for calling [Business name], this is ${member.name}. How can I help you today?`} />
            </div>
          </section>
          <section aria-labelledby="hours-h" className="card card-pad stack">
            <h2 id="hours-h" className="h2">Working hours</h2>
            <div className="inline between"><span>Mon – Fri</span><strong>24 hours</strong></div>
            <div className="inline between"><span>Sat – Sun</span><strong>24 hours</strong></div>
            <p className="small muted">After your office closes, {member.name} books appointments and takes messages only.</p>
          </section>
          <section aria-labelledby="apps-h" className="card card-pad stack">
            <h2 id="apps-h" className="h2">Apps and sites</h2>
            {[['Phone line', true], ['Google Calendar', true], ['Website chat', true], ['CRM', false]].map(([n, c]) => (
              <div key={n} className="inline between" style={{ minHeight: 44 }}>
                <span style={{ fontWeight: 500 }}>{n}</span>
                {c ? <span className="pill tone-accent">Connected</span> : <Link to="member" param={member.id} query={{ tab: 'Site tabs' }} className="btn btn-sm">Sign in</Link>}
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
