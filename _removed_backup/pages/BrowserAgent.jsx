import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { Link } from '../router.jsx';
import * as api from '../api/client.js';
import { AGENT_RULES, BROWSER_SITES, RISK } from '../data/browserAgent.js';
import { agentBlockedBy } from '../data/capabilities.js';
import { Icon, PageHeader, Tabs, Toggle } from '../components/ui.jsx';

export const siteById = Object.fromEntries(BROWSER_SITES.map((s) => [s.id, s]));
// Live computer tasks (GUI-Owl on this machine) aren't tied to one website.
const COMPUTER = { id: 'computer', name: 'This computer', short: 'PC', tone: 'accent', domain: 'this computer', can: [], risk: 'low', note: '' };
const siteOf = (id) => siteById[id] || COMPUTER;

const STATUS = {
  approval: { label: 'Waiting for your OK', tone: 'warn' },
  queued: { label: 'Queued', tone: 'gray' },
  running: { label: 'Working…', tone: 'blue' },
  'needs-you': { label: 'Needs you', tone: 'warn' },
  done: { label: 'Posted', tone: 'accent' },
  failed: { label: 'Couldn’t finish', tone: 'danger' },
  stopped: { label: 'Stopped', tone: 'gray' },
};
const TABS = [
  { label: 'Needs you', match: ['needs-you', 'approval'] },
  { label: 'In progress', match: ['queued', 'running'] },
  { label: 'Done', match: ['done'] },
  { label: 'All', match: null },
];

export function SiteMark({ site, size = 40 }) {
  return <span aria-hidden="true" className={`avatar tone-${site.tone}`} style={{ width: size, height: size, borderRadius: size / 4, fontSize: size * 0.36 }}>{site.short}</span>;
}

function Modal({ labelledBy, onClose, children, width = 540 }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.querySelector('input, textarea, select, button.btn-primary')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={labelledBy} className="modal stack" style={{ '--gap': '16px', maxWidth: width }}>{children}</div>
    </div>
  );
}

// What's missing before the agent can work on a site (empty = ready).
export function agentBlockers(state, siteId) {
  const { agent, agentSites } = state;
  const s = agentSites[siteId] || {};
  const out = [];
  // You turned this action off for this account on the Sign-ins page.
  const cap = agentBlockedBy(siteId);
  if (cap) out.push(`${cap.capability} is turned off for ${cap.name} — turn it back on in Sign-ins`);
  if (!agent.paired) out.push('Set up the helper app on your computer');
  else if (!agent.online) out.push(`Turn on ${agent.computer} (the helper app is offline)`);
  if (agent.paused) out.push('Resume the browser agent');
  if (!s.allowed) out.push(`Allow the agent to use ${siteById[siteId]?.name}`);
  else if (!s.loggedIn) out.push(`Log in to ${siteById[siteId]?.name} in your browser`);
  return out;
}

/**
 * Approve one exact post for the browser agent. Used here and from Hiring / Social media.
 * draft: { site, kind, title, content, cost? }
 */
export function ApproveDialog({ draft, onClose, onApproved }) {
  const { state, actions } = useStore();
  const site = siteById[draft.site];
  const blockers = agentBlockers(state, draft.site);
  const [ok, setOk] = useState(false);
  const [maxCost, setMaxCost] = useState(draft.cost?.amount ?? (site.cost ? 10 : 0));
  const existing = draft.id && state.agentTasks.find((t) => t.id === draft.id);

  const approve = () => {
    const cost = site.cost ? { amount: Number(maxCost) || 0, approved: true } : undefined;
    if (existing) actions.approveAgentTask({ ...existing, cost }, cost?.amount);
    else actions.addAgentTask({ ...draft, cost }, true);
    onApproved?.();
    onClose();
  };

  return (
    <Modal labelledBy="ap-h" onClose={onClose}>
      <div className="inline between" style={{ flexWrap: 'nowrap' }}>
        <div className="inline" style={{ gap: 12, flexWrap: 'nowrap' }}>
          <SiteMark site={site} size={40} />
          <div className="stack" style={{ '--gap': '0px' }}>
            <h2 id="ap-h" style={{ font: '600 20px var(--display)' }}>Post on {site.name}?</h2>
            <span className="tiny muted">{draft.kind} · using your own logged-in account</span>
          </div>
        </div>
        <button type="button" className="btn btn-sm btn-ghost" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      </div>

      <div className="stack" style={{ '--gap': '6px' }}>
        <span className="label-caps">Exactly what will be posted</span>
        <div className="small" style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, lineHeight: 1.55, whiteSpace: 'pre-line', maxHeight: 220, overflowY: 'auto' }}>{draft.content}</div>
        <span className="tiny muted">The agent types this word for word. To change it, edit it first and approve again.</span>
      </div>

      {site.cost && (
        <label className="inline small" style={{ gap: 8 }}>
          <span style={{ fontWeight: 600 }}>{site.name} may charge to post. Pay up to</span>
          <span className="muted">$</span>
          <input type="number" min={0} className="input" style={{ width: 90, minHeight: 36 }} value={maxCost} onChange={(e) => setMaxCost(e.target.value)} />
          <span className="tiny muted">It stops and asks if the price is higher.</span>
        </label>
      )}

      <div className="small" style={{ background: 'var(--warn-soft)', color: 'var(--warn-ink)', borderRadius: 10, padding: '10px 12px', lineHeight: 1.5 }}>{site.note}</div>

      {blockers.length > 0 ? (
        <div className="soft-box stack" style={{ '--gap': '6px' }}>
          <span className="small" style={{ fontWeight: 600 }}>Before the agent can post here:</span>
          <ul className="small ink2" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
          <Link to="agent" className="btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={onClose}>Open Browser agent</Link>
        </div>
      ) : (
        <label className="inline small" style={{ gap: 10, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} style={{ width: 18, height: 18, marginTop: 1, accentColor: 'var(--accent)' }} />
          <span>I approve posting this exact text from my {site.name} account{site.cost ? `, paying up to $${Number(maxCost) || 0}` : ''}.</span>
        </label>
      )}

      <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        {!existing && blockers.length > 0 && (
          <button type="button" className="btn" onClick={() => { actions.addAgentTask(draft, false); onApproved?.(); onClose(); }}>Save for later</button>
        )}
        <button type="button" className="btn btn-primary" disabled={!ok || blockers.length > 0} onClick={approve}>Approve &amp; post</button>
      </div>
    </Modal>
  );
}

export function TaskCard({ task, compact }) {
  const { actions } = useStore();
  const site = siteOf(task.site);
  const [showText, setShowText] = useState(false);
  const [approving, setApproving] = useState(false);
  const st = STATUS[task.status] || { label: task.status, tone: 'gray' };
  const isComputer = site.id === 'computer';
  return (
    <article className="card stack" style={{ padding: 18, '--gap': '12px', borderColor: task.status === 'needs-you' ? '#F0D3A8' : undefined }}>
      <div className="inline" style={{ flexWrap: 'nowrap', gap: 12, alignItems: 'flex-start' }}>
        <SiteMark site={site} size={36} />
        <div className="stack grow" style={{ '--gap': '2px', minWidth: 0 }}>
          <span className="h3">{task.title}</span>
          <span className="tiny muted">{site.name} · {task.kind} · {task.created}{task.cost?.amount ? ` · up to $${task.cost.amount}` : ''}</span>
        </div>
        <span className={`pill tone-${st.tone}`}>{task.status === 'running' && <span className="dot" />}{st.label}</span>
      </div>

      {!compact && task.steps.length > 0 && (
        <ol className="stack" style={{ listStyle: 'none', margin: 0, padding: '0 0 0 14px', borderLeft: '2px solid var(--border)', '--gap': '4px' }}>
          {task.steps.map(([at, text], i) => (
            <li key={i} className="inline small" style={{ flexWrap: 'nowrap', gap: 10 }}>
              <span className="tiny muted" style={{ flex: '0 0 58px' }}>{at}</span><span className="ink2">{text}</span>
            </li>
          ))}
        </ol>
      )}

      {task.status === 'needs-you' && task.needsYou && (
        <div className="stack" style={{ '--gap': '8px', padding: 12, borderRadius: 10, background: 'var(--warn-soft)' }}>
          <span className="small" style={{ color: 'var(--warn-ink)', lineHeight: 1.5 }}><strong>Your turn:</strong> {task.needsYou}</span>
          <div className="inline" style={{ gap: 8 }}>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => actions.continueAgentTask(task)}>I did it, continue</button>
            <button type="button" className="btn btn-sm" onClick={() => actions.stopAgentTask(task.id)}>Stop this task</button>
          </div>
        </div>
      )}

      {task.error && ['failed', 'stopped'].includes(task.status) && (
        <div className="small" style={{ background: task.status === 'failed' ? 'var(--danger-soft)' : 'var(--bg)', color: task.status === 'failed' ? 'var(--danger-ink)' : 'var(--ink-2)', borderRadius: 10, padding: '10px 12px', lineHeight: 1.5 }}>{task.error}</div>
      )}

      {task.status === 'done' && task.proof && (
        <div className="inline" style={{ gap: 12, flexWrap: 'nowrap', alignItems: 'center' }}>
          {task.proof.shotUrl
            ? <img src={task.proof.shotUrl} alt={`Screenshot of the live post on ${site.name}`} style={{ width: 96, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} />
            : <span aria-hidden="true" className="tone-gray" style={{ width: 96, height: 64, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="file" /></span>}
          <div className="stack" style={{ '--gap': '2px', minWidth: 0 }}>
            <span className="small" style={{ fontWeight: 600 }}>Proof saved</span>
            <a href={task.proof.url} target="_blank" rel="noopener noreferrer" className="tiny" style={{ overflowWrap: 'anywhere' }}>{task.proof.url} ↗</a>
          </div>
        </div>
      )}

      <div className="inline" style={{ gap: 8 }}>
        <button type="button" className="btn btn-sm btn-ghost" style={{ paddingLeft: 0 }} aria-expanded={showText} onClick={() => setShowText(!showText)}>
          <Icon name={showText ? 'down' : 'next'} size={14} />{isComputer ? (showText ? 'Hide approved steps' : 'Show approved steps') : (showText ? 'Hide post' : 'Show post')}
        </button>
        <span className="grow" />
        {task.status === 'approval' && !isComputer && <>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setApproving(true)}>Review &amp; approve</button>
          <button type="button" className="btn btn-sm btn-ghost btn-text-danger" onClick={() => actions.stopAgentTask(task.id)}>Discard</button>
        </>}
        {['queued', 'running'].includes(task.status) && <button type="button" className="btn btn-sm btn-text-danger" onClick={() => actions.stopAgentTask(task.id)}><Icon name="pause" size={14} />Stop</button>}
        {['failed', 'stopped'].includes(task.status) && !isComputer && api.usingMockData && <button type="button" className="btn btn-sm" onClick={() => setApproving(true)}>Try again</button>}
      </div>
      {showText && (isComputer && task.planSteps?.length
        ? <ol className="small soft-box" style={{ margin: 0, paddingLeft: 32, lineHeight: 1.6 }}>{task.planSteps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        : <div className="small soft-box" style={{ whiteSpace: 'pre-line', lineHeight: 1.55 }}>{task.content}</div>)}

      {approving && <ApproveDialog draft={task} onClose={() => setApproving(false)} />}
    </article>
  );
}

export default function BrowserAgent() {
  const { state, actions } = useStore();
  const { agent, agentSites, agentTasks, agentLimits } = state;
  const [tab, setTab] = useState(null);
  const [pairCode, setPairCode] = useState(null);
  const [accepting, setAccepting] = useState(null);
  const [busySite, setBusySite] = useState('');

  const counts = TABS.map((t) => agentTasks.filter((x) => !t.match || t.match.includes(x.status)).length);
  const active = tab || (counts[0] ? 'Needs you' : counts[1] ? 'In progress' : 'All');
  const match = TABS.find((t) => t.label === active).match;
  const shown = agentTasks.filter((t) => !match || match.includes(t.status));
  const running = agentTasks.some((t) => ['queued', 'running', 'needs-you'].includes(t.status));

  const getCode = async () => { try { setPairCode((await api.pairAgent()).code); } catch { setPairCode('error'); } };
  const check = async (id) => {
    setBusySite(id);
    try { const r = await api.checkAgentSite(id); actions.setAgentSite(id, { loggedIn: !!r.loggedIn, checked: `Today ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` }); }
    catch { /* helper offline */ }
    setBusySite('');
  };

  return (
    <>
      <PageHeader title="Browser agent" sub="For sites with no app connection, your AI posts for you in your own browser, using your own logged-in accounts. It only posts what you approve, and it stops and asks you whenever a site wants a person.">
        {running && <button type="button" className="btn btn-text-danger" style={{ borderColor: '#E9B8B3', background: 'var(--danger-soft)' }} onClick={actions.stopAllAgentTasks}><Icon name="pause" size={16} />Stop everything</button>}
      </PageHeader>

      {/* ---- Helper app ---- */}
      <section aria-labelledby="helper-h" className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head"><h2 id="helper-h" className="h2">Helper app</h2><span className="small muted">Runs on your computer, next to your browser</span></div>
        {agent.paired ? (
          <div className="card-row" style={{ gap: 16 }}>
            <span aria-hidden="true" className="avatar tone-accent" style={{ width: 44, height: 44, borderRadius: 12 }}><Icon name="settings" /></span>
            <div className="stack grow" style={{ '--gap': '2px', flex: '1 1 200px' }}>
              <span className="h3">{agent.computer}</span>
              <span className="tiny muted">Helper {agent.version} · last seen {agent.lastSeen}</span>
            </div>
            <span className={`pill tone-${agent.paused ? 'gray' : agent.online ? 'accent' : 'danger'}`}><span className="dot" />{agent.paused ? 'Paused' : agent.online ? 'Online' : 'Offline'}</span>
            {!agent.live && <>
              <span className="inline small" style={{ gap: 4 }}>
                <Toggle checked={!agent.paused} onChange={(v) => { actions.setAgent({ paused: !v }); if (!v) actions.stopAllAgentTasks(); }} label="Browser agent on" />Agent on
              </span>
              <button type="button" className="btn btn-sm btn-ghost btn-text-danger" onClick={() => { api.unpairAgent().catch(console.error); actions.stopAllAgentTasks(); actions.setAgent({ paired: false, online: false }); setPairCode(null); }}>Unpair</button>
            </>}
          </div>
        ) : agent.live ? (
          <div className="card-row small" style={{ color: 'var(--danger-ink)', lineHeight: 1.5 }}>
            GUI-Owl wasn’t found on this computer. Check OWL_AGENT and OWL_PYTHON in server/.env, then restart the server.
          </div>
        ) : (
          <div className="stack" style={{ padding: '18px 24px', '--gap': '14px' }}>
            <ol className="stack small ink2" style={{ margin: 0, paddingLeft: 20, '--gap': '8px', lineHeight: 1.5 }}>
              <li>Install the helper app on the computer where you’re logged into your business accounts.</li>
              <li>Open it and choose <strong>Pair with AI Employees</strong>.</li>
              <li>Type this code into the helper: {pairCode
                ? <strong style={{ font: '600 20px var(--display)', letterSpacing: 3, marginLeft: 6 }}>{pairCode === 'error' ? 'couldn’t get a code' : pairCode}</strong>
                : <button type="button" className="btn btn-sm" style={{ marginLeft: 6 }} onClick={getCode}>Get a pairing code</button>}
              </li>
            </ol>
            <div className="inline" style={{ gap: 10 }}>
              <a className="btn btn-primary" href="#/agent" aria-disabled="true" onClick={(e) => e.preventDefault()} title="The download link goes here once the helper is packaged">Download the helper app</a>
              {api.usingMockData && pairCode && <button type="button" className="btn" onClick={() => actions.setAgent({ paired: true, online: true, computer: 'Office-PC', version: '0.1.0', lastSeen: 'just now' })}>Sample mode: pretend it paired</button>}
            </div>
          </div>
        )}
        {agent.paired && !agent.live && (
          <div className="card-row" style={{ background: 'var(--surface-2)', gap: 20 }}>
            <label className="inline small" style={{ gap: 8 }}>
              <span style={{ fontWeight: 600 }}>At most</span>
              <input type="number" min={1} max={50} className="input" style={{ width: 70, minHeight: 36 }} value={agentLimits.perSitePerDay}
                onChange={(e) => actions.setAgentLimits({ perSitePerDay: Math.max(1, Number(e.target.value) || 1) })} />
              <span className="muted">posts per site per day</span>
            </label>
            <label className="inline small" style={{ gap: 8 }}>
              <span style={{ fontWeight: 600 }}>Wait at least</span>
              <input type="number" min={1} max={240} className="input" style={{ width: 70, minHeight: 36 }} value={agentLimits.minMinutesBetween}
                onChange={(e) => actions.setAgentLimits({ minMinutesBetween: Math.max(1, Number(e.target.value) || 1) })} />
              <span className="muted">minutes between posts on the same site</span>
            </label>
          </div>
        )}
      </section>

      {agent.live && agent.paired && <ComputerTaskBox computer={agent.computer} busy={agent.busy} />}

      {/* ---- Tasks ---- */}
      <section aria-labelledby="tasks-h" className="stack" style={{ '--gap': '14px' }}>
        <h2 id="tasks-h" className="h2">Tasks</h2>
        <Tabs label="Tasks" value={active} onChange={setTab} tabs={TABS.map((t, i) => ({ label: t.label, count: counts[i] }))} />
        {shown.length === 0
          ? <div className="card empty"><Icon name="check" size={36} color="var(--accent)" /><span className="h3">Nothing here</span><span className="small muted">Approved posts from Hiring and Social media show up here.</span></div>
          : <div className="grid-auto" style={{ '--min': '360px', gap: 16, alignItems: 'start' }}>{shown.map((t) => <TaskCard key={t.id} task={t} />)}</div>}
      </section>

      {/* ---- Sites ---- */}
      <section aria-labelledby="sites-h" className="stack" style={{ '--gap': '14px' }}>
        <div className="stack" style={{ '--gap': '4px' }}>
          <h2 id="sites-h" className="h2">Sites the agent can use</h2>
          <span className="small muted">Turn on only the sites you want. The agent uses whatever account you’re logged into in your browser.</span>
          {agent.live && <span className="small" style={{ background: 'var(--warn-soft)', color: 'var(--warn-ink)', borderRadius: 10, padding: '10px 12px', marginTop: 6 }}>Not live yet: posting on these sites needs a GUI-Owl script for each site, which hasn’t been written. Use “Copy post” on a job for now, or run a computer task above.</span>}
        </div>
        <div className="grid-auto" style={{ '--min': '300px', gap: 16 }}>
          {BROWSER_SITES.map((s) => {
            const acc = agentSites[s.id] || {};
            return (
              <article key={s.id} className="card stack" style={{ padding: 18, '--gap': '10px' }}>
                <div className="inline" style={{ flexWrap: 'nowrap', gap: 12 }}>
                  <SiteMark site={s} />
                  <div className="stack grow" style={{ '--gap': '2px' }}><span className="h3">{s.name}</span><span className="tiny muted">{s.can.join(' · ')}</span></div>
                  <Toggle checked={!!acc.allowed} label={`Let the agent use ${s.name}`}
                    onChange={(v) => (v ? setAccepting(s) : actions.setAgentSite(s.id, { allowed: false }))} />
                </div>
                <span className="inline" style={{ gap: 6 }}><span className={`pill tone-${RISK[s.risk].tone}`}>{RISK[s.risk].label}</span>{s.cost && <span className="pill tone-gray">May charge to post</span>}</span>
                <span className="tiny ink2" style={{ lineHeight: 1.5, flex: 1 }}>{s.note}</span>
                {acc.allowed && (
                  <div className="inline between" style={{ borderTop: '1px solid var(--border-soft)', paddingTop: 10 }}>
                    <span className="small" style={{ color: acc.loggedIn ? 'var(--accent-ink)' : 'var(--warn-ink)', fontWeight: 600 }}>
                      {acc.loggedIn ? `✓ Logged in${acc.checked ? ` · checked ${acc.checked}` : ''}` : 'Not logged in yet'}
                    </span>
                    <span className="inline" style={{ gap: 6 }}>
                      {!acc.loggedIn && <button type="button" className="btn btn-sm" disabled={!agent.paired} onClick={() => api.openAgentLogin(s.id).catch(console.error)} title={`Opens ${s.name}’s login page on ${agent.computer || 'your computer'}`}>Open login</button>}
                      <button type="button" className="btn btn-sm btn-ghost" disabled={!agent.paired || busySite === s.id} onClick={() => check(s.id)}>{busySite === s.id ? 'Checking…' : 'Check'}</button>
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="rules-h" className="card card-pad stack" style={{ '--gap': '14px' }}>
        <h2 id="rules-h" className="h2">How the agent behaves</h2>
        <div className="grid-auto" style={{ '--min': '280px', gap: 12 }}>
          {AGENT_RULES.map(([t, d]) => (
            <div key={t} className="soft-box stack" style={{ '--gap': '4px', padding: 14 }}>
              <span className="inline small" style={{ fontWeight: 600, gap: 6 }}><Icon name="check" size={14} strokeWidth={3} color="var(--accent)" />{t}</span>
              <span className="tiny ink2" style={{ lineHeight: 1.5 }}>{d}</span>
            </div>
          ))}
        </div>
        <span className="tiny muted">“Pause entire team” in the menu also stops the browser agent right away.</span>
      </section>

      {accepting && (
        <Modal labelledBy="acc-h" onClose={() => setAccepting(null)} width={480}>
          <div className="inline" style={{ gap: 12, flexWrap: 'nowrap' }}><SiteMark site={accepting} /><h2 id="acc-h" style={{ font: '600 20px var(--display)' }}>Let the agent use {accepting.name}?</h2></div>
          <p className="small ink2" style={{ lineHeight: 1.55 }}>
            The agent will post on {accepting.name} using the account you’re logged into, but only posts you approve, one at a time, at a human pace.
          </p>
          <div className="small" style={{ background: 'var(--warn-soft)', color: 'var(--warn-ink)', borderRadius: 10, padding: '10px 12px', lineHeight: 1.5 }}>
            <strong>{RISK[accepting.risk].label}.</strong> {accepting.note} If {accepting.name} decides your account is automated, it may limit or suspend it. That risk is on your account.
          </div>
          <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={() => setAccepting(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={() => { actions.setAgentSite(accepting.id, { allowed: true, riskAccepted: true }); setAccepting(null); }}>I understand, turn it on</button>
          </div>
        </Modal>
      )}
    </>
  );
}

// Live: type a task → GUI-Owl previews its steps (nothing happens yet) → you approve → it runs exactly those steps.
function ComputerTaskBox({ computer, busy }) {
  const { actions } = useStore();
  const [command, setCommand] = useState('');
  const [preview, setPreview] = useState(null);   // { previewId, steps }
  const [state, setState] = useState('idle');     // idle | planning | running
  const [error, setError] = useState('');
  const examples = ['open firefox and search weather in boston', 'open the files app', 'open firefox, go to gmail.com'];

  const plan = async (e) => {
    e?.preventDefault();
    if (!command.trim()) return;
    setState('planning'); setError(''); setPreview(null);
    try { setPreview(await actions.previewComputerTask(command.trim())); } catch (err) { setError(err.message); }
    setState('idle');
  };
  const run = async () => {
    setState('running'); setError('');
    try { await actions.runComputerTask(preview.previewId); setPreview(null); setCommand(''); } catch (err) { setError(err.message); }
    setState('idle');
  };

  return (
    <section aria-labelledby="ct-h" className="card card-pad stack" style={{ '--gap': '14px' }}>
      <div className="inline between">
        <div className="stack" style={{ '--gap': '2px' }}>
          <h2 id="ct-h" className="h2">Run a task on this computer</h2>
          <span className="small muted">GUI-Owl uses the mouse and keyboard on {computer}. You see its plan first; it only does the steps you approve.</span>
        </div>
        <span className="pill tone-accent"><span className="dot" />Live</span>
      </div>
      <form onSubmit={plan} className="inline" style={{ gap: 10, flexWrap: 'nowrap' }}>
        <label className="sr-only" htmlFor="ct-cmd">Task</label>
        <input id="ct-cmd" className="input" placeholder="e.g. open firefox and search weather in boston" value={command}
          onChange={(e) => { setCommand(e.target.value); setPreview(null); }} maxLength={500} />
        <button type="submit" className="btn" disabled={!command.trim() || state !== 'idle'}>{state === 'planning' ? 'Planning…' : 'Preview steps'}</button>
      </form>
      {!preview && !command && (
        <div className="inline" style={{ gap: 6 }}>
          <span className="tiny muted">Try:</span>
          {examples.map((x) => <button key={x} type="button" className="chip chip-sm" onClick={() => setCommand(x)}>{x}</button>)}
        </div>
      )}
      {error && <div role="alert" className="small" style={{ color: 'var(--danger-ink)', background: 'var(--danger-soft)', border: '1px solid #F2C9C4', borderRadius: 10, padding: '10px 12px' }}>{error}</div>}
      {preview && (
        <div className="stack" style={{ '--gap': '10px', padding: 14, borderRadius: 10, border: '1px solid var(--border)' }}>
          <span className="label-caps">GUI-Owl will do exactly this</span>
          <ol className="small" style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>{preview.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          <div className="small" style={{ background: 'var(--warn-soft)', color: 'var(--warn-ink)', borderRadius: 10, padding: '10px 12px', lineHeight: 1.5 }}>
            It will take over the mouse and keyboard. Don’t use the computer while it runs. To stop it instantly, push the mouse into any screen corner.
          </div>
          <div className="inline" style={{ gap: 10 }}>
            <button type="button" className="btn btn-primary" disabled={state !== 'idle'} onClick={run}>{state === 'running' ? 'Starting…' : busy ? 'Approve (runs after the current task)' : 'Approve & run these steps'}</button>
            <button type="button" className="btn" onClick={() => setPreview(null)}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}
