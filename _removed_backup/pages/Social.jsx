import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import * as api from '../api/client.js';
import { SOCIAL_ABILITIES, SOCIAL_GROUPS, SOCIAL_PLATFORMS } from '../data/mockData.js';
import { SOCIAL_KEYS } from '../data/platformKeys.js';
import { ONE_CLICK_READY } from '../config.js';
import { Icon, PageHeader, Toggle } from '../components/ui.jsx';
import KeysForm from '../components/KeysForm.jsx';
import { Link } from '../router.jsx';
import { agentBlockers, siteById } from './BrowserAgent.jsx';

const byId = Object.fromEntries(SOCIAL_PLATFORMS.map((p) => [p.id, p]));

// How a platform can be connected today: one-click (our approved app), the business's own keys,
// and/or the browser agent (posts in the customer's own logged-in browser).
function ways(id) {
  const keys = SOCIAL_KEYS[id] || { support: 'no' };
  return { oneClick: !!ONE_CLICK_READY[id], keys: keys.support !== 'no' ? keys : null, why: keys.why, browser: siteById[id] || null };
}
const canConnect = (w) => w.oneClick || w.keys || w.browser;
function Availability({ id }) {
  const w = ways(id);
  if (w.oneClick) return <span className="pill tone-accent">One-click connect</span>;
  if (w.keys?.support === 'yes') return <span className="pill tone-blue">Use your own keys</span>;
  if (w.keys) return <span className="pill tone-warn">Own keys, with limits</span>;
  if (w.browser) return <span className="pill tone-purple">Through your browser</span>;
  return <span className="pill tone-gray">Coming soon</span>;
}

function Mark({ p, size = 40 }) {
  return <span aria-hidden="true" className={`avatar tone-${p.tone}`} style={{ width: size, height: size, borderRadius: size / 4, fontSize: size * 0.36 }}>{p.short}</span>;
}

export default function Social({ route }) {
  const { state, actions } = useStore();
  const { social, team } = state;
  const [connecting, setConnecting] = useState(null);
  const [notice, setNotice] = useState('');

  // Opened from a link (#/social?connect=tiktok), or back from the platform (#/social?connected=tiktok)
  useEffect(() => {
    const want = route?.query.get('connect');
    if (want && byId[want] && !social[want]) setConnecting({ id: want });
    const back = route?.query.get('connected');
    if (back && byId[back]) {
      api.getSocialAccounts()
        .then((all) => Object.entries(all).forEach(([id, acc]) => actions.connectSocial(id, acc)))
        .catch(console.error);
      setNotice(`${byId[back].name} is connected.`);
    }
  }, [route?.query.toString()]); // eslint-disable-line react-hooks/exhaustive-deps

  const connectedIds = SOCIAL_PLATFORMS.filter((p) => social[p.id]).map((p) => p.id);
  const managerName = (id) => team.find((m) => m.id === id)?.name;

  return (
    <>
      <PageHeader title="Social media" sub="Connect your business’s social accounts so your AI team can post, reply to comments, answer messages and keep an eye on reviews, within the limits you set.">
        <span className="pill tone-accent" style={{ fontSize: 13, padding: '6px 12px' }}>{connectedIds.length} of {SOCIAL_PLATFORMS.length} connected</span>
      </PageHeader>

      <div role="status" aria-live="polite" className={notice ? 'pill tone-accent' : 'sr-only'} style={notice ? { alignSelf: 'flex-start', fontSize: 13, padding: '8px 14px' } : undefined}>
        {notice && <Icon name="check" size={14} strokeWidth={3} />}{notice}
      </div>

      {connectedIds.length > 0 && (
        <section aria-labelledby="sc-h" className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head"><h2 id="sc-h" className="h2">Connected accounts</h2><span className="small muted">Change what each one can do at any time</span></div>
          {connectedIds.map((id) => (
            <ConnectedRow key={id} p={byId[id]} acc={social[id]} managerName={managerName(social[id].managedBy)}
              onChange={(c) => actions.updateSocial(id, c)} onReplaceKeys={() => setConnecting({ id })}
              onDisconnect={() => { actions.disconnectSocial(id); setNotice(`${byId[id].name} was disconnected. Your AI team can no longer use it.`); }} />
          ))}
        </section>
      )}

      {SOCIAL_GROUPS.map((g) => {
        const list = SOCIAL_PLATFORMS.filter((p) => p.group === g && !social[p.id]);
        if (!list.length) return null;
        return (
          <section key={g} aria-labelledby={`g-${g}`} className="stack" style={{ '--gap': '14px' }}>
            <h2 id={`g-${g}`} className="h2">{g}</h2>
            <div className="grid-auto" style={{ '--min': '260px', gap: 16 }}>
              {list.map((p) => (
                <article key={p.id} className="card stack" style={{ padding: 18, '--gap': '12px' }}>
                  <div className="inline" style={{ flexWrap: 'nowrap', gap: 12 }}>
                    <Mark p={p} />
                    <div className="stack grow" style={{ '--gap': '2px' }}>
                      <span className="h3">{p.name}</span>
                      <span className="tiny muted">{p.can.map((c) => SOCIAL_ABILITIES[c]).join(' · ')}</span>
                    </div>
                  </div>
                  <span className="small ink2" style={{ lineHeight: 1.45, flex: 1 }}>{p.needs}</span>
                  {!ways(p.id).oneClick && !ways(p.id).keys && <span className="tiny muted" style={{ lineHeight: 1.45 }}>{ways(p.id).why} {ways(p.id).browser ? 'Until then, the browser agent can post from your own logged-in account.' : 'We’re waiting on their approval.'}</span>}
                  <div className="inline between">
                    <Availability id={p.id} />
                    {canConnect(ways(p.id))
                      ? <button type="button" className="btn btn-sm" style={{ color: 'var(--accent)', borderColor: 'var(--accent)' }} onClick={() => setConnecting({ id: p.id })}>Connect</button>
                      : <button type="button" className="btn btn-sm" disabled>Coming soon</button>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}

      <p className="small muted">Missing a platform? Ask us to add it.</p>

      {connecting && (
        <ConnectDialog p={byId[connecting.id]} team={team} existing={social[connecting.id]}
          onClose={() => setConnecting(null)}
          onDone={(acc) => { actions.connectSocial(connecting.id, acc); setNotice(`${byId[connecting.id].name} is connected.`); setConnecting(null); }} />
      )}
    </>
  );
}

function ConnectedRow({ p, acc, managerName, onChange, onDisconnect, onReplaceKeys }) {
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const on = p.can.filter((c) => acc.perms?.[c]);
  return (
    <div style={{ borderBottom: '1px solid var(--border-soft)' }}>
      <div className="card-row" style={{ borderBottom: 'none' }}>
        <Mark p={p} />
        <div className="stack grow" style={{ '--gap': '2px', flex: '1 1 200px' }}>
          <span className="h3">{p.name}</span>
          <span className="tiny muted">{acc.account}{acc.since ? ` · connected ${acc.since}` : ''}{acc.method === 'keys' ? ' · your own keys' : acc.method === 'browser' ? ' · through your browser' : ''}</span>
        </div>
        <div className="stack" style={{ '--gap': '2px', flex: '2 1 240px' }}>
          <span className="small">{managerName ? `Run by ${managerName}` : 'No one assigned yet'}{acc.askFirst ? ' · asks you before posting' : ''}</span>
          <span className="tiny muted">{on.length ? on.map((c) => SOCIAL_ABILITIES[c]).join(' · ') : 'Can’t do anything yet'}</span>
        </div>
        <span className="pill tone-accent"><span className="dot" />Connected</span>
        <button type="button" className="btn btn-sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Done' : 'Settings'}</button>
      </div>
      {open && (
        <div className="stack" style={{ padding: '4px 24px 20px 76px', '--gap': '14px' }}>
          <label className="inline small" style={{ gap: 10 }}>
            <span style={{ fontWeight: 600 }}>Who runs this account</span>
            <select className="select" style={{ width: 'auto', minHeight: 36 }} value={acc.managedBy || ''} onChange={(e) => onChange({ managedBy: e.target.value || null })}>
              <option value="">No one yet</option>
              {state.team.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.role}</option>)}
            </select>
          </label>
          <div className="grid-auto" style={{ '--min': '220px', gap: 4 }}>
            {p.can.map((c) => (
              <span key={c} className="inline small" style={{ gap: 4 }}>
                <Toggle checked={!!acc.perms?.[c]} label={`${p.name}: ${SOCIAL_ABILITIES[c]}`} onChange={(v) => onChange({ perms: { ...acc.perms, [c]: v } })} />
                {SOCIAL_ABILITIES[c]}
              </span>
            ))}
            <span className="inline small" style={{ gap: 4 }}>
              <Toggle checked={!!acc.askFirst} label={`${p.name}: ask me before posting`} onChange={(v) => onChange({ askFirst: v })} />
              Ask me before anything is posted
            </span>
          </div>
          <div className="inline" style={{ gap: 8 }}>
            {acc.method === 'keys' && <button type="button" className="btn btn-sm" onClick={onReplaceKeys}>Replace keys</button>}
            <button type="button" className="btn btn-sm btn-ghost btn-text-danger" onClick={onDisconnect}>Disconnect {p.name}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function ConnectDialog({ p, team, existing, onClose, onDone }) {
  const w = ways(p.id);
  const replacing = existing?.method === 'keys';
  const [step, setStep] = useState(replacing ? 'keys' : 'setup'); // setup → keys | (oauth) | signin (sample mode)
  const [method, setMethod] = useState(w.oneClick ? 'oneClick' : w.keys ? 'keys' : 'browser');
  const { state } = useStore();
  const blockers = w.browser ? agentBlockers(state, p.id) : [];
  const [perms, setPerms] = useState(existing?.perms || Object.fromEntries(p.can.map((c) => [c, true])));
  const [askFirst, setAskFirst] = useState(existing ? !!existing.askFirst : true);
  const [managedBy, setManagedBy] = useState(existing?.managedBy ?? (team.find((m) => m.roleId === 'social')?.id || ''));
  const [account, setAccount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.querySelector('input, select')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const settings = { perms, askFirst, managedBy: managedBy || null };

  const next = () => {
    if (method === 'keys') return setStep('keys');
    if (method === 'browser') return setStep('browser');
    const url = api.socialConnectUrl(p.id, settings);
    if (url) { window.location.href = url; return; } // real backend: platform login + approval
    setStep('signin');
  };

  const submitKeys = async (keys) => {
    setBusy(true); setError('');
    try {
      const res = await api.connectSocialWithKeys(p.id, { keys, ...settings });
      if (res?.redirectUrl) { window.location.href = res.redirectUrl; return; } // one more sign-in (e.g. YouTube)
      onDone({ account: res?.account || existing?.account || '[Business name]', ...settings, method: 'keys', since: existing?.since || today });
    } catch {
      setError(`${p.name} didn’t accept those keys. Check each one was copied in full, with no extra spaces.`);
    }
    setBusy(false);
  };

  const Option = ({ id, title, desc, disabled, tag }) => (
    <label className="card inline" style={{ padding: 14, gap: 12, flexWrap: 'nowrap', alignItems: 'flex-start', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.55 : 1, borderColor: method === id ? 'var(--accent)' : undefined, background: method === id ? 'var(--accent-soft)' : undefined }}>
      <input type="radio" name="method" checked={method === id} disabled={disabled} onChange={() => setMethod(id)} style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--accent)' }} />
      <span className="stack" style={{ '--gap': '2px' }}>
        <span className="inline" style={{ gap: 8 }}><strong>{title}</strong>{tag}</span>
        <span className="small muted" style={{ lineHeight: 1.45 }}>{desc}</span>
      </span>
    </label>
  );

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="cd-h" className="modal stack" style={{ '--gap': '18px', maxWidth: 560 }}>
        <div className="inline between" style={{ flexWrap: 'nowrap' }}>
          <div className="inline" style={{ gap: 12, flexWrap: 'nowrap' }}>
            <Mark p={p} size={44} />
            <h2 id="cd-h" style={{ font: '600 22px var(--display)' }}>{replacing ? `Replace ${p.name} keys` : `Connect ${p.name}`}</h2>
          </div>
          <button type="button" className="btn btn-sm btn-ghost" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>

        {step === 'setup' && (
          <>
            <div className="soft-box small ink2" style={{ lineHeight: 1.5 }}><strong>Before you start:</strong> {p.needs}</div>
            <div className="stack" style={{ '--gap': '6px' }}>
              <span className="label-caps">What your AI team may do</span>
              {p.can.map((c) => (
                <label key={c} className="inline small" style={{ gap: 10, minHeight: 32 }}>
                  <input type="checkbox" checked={!!perms[c]} onChange={(e) => setPerms({ ...perms, [c]: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />
                  {SOCIAL_ABILITIES[c]}
                </label>
              ))}
              <label className="inline small" style={{ gap: 10, minHeight: 32 }}>
                <input type="checkbox" checked={askFirst} onChange={(e) => setAskFirst(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />
                Ask me before anything is posted (goes to Approvals)
              </label>
            </div>
            <label className="field">
              <span className="field-label">Who runs this account</span>
              <select className="select" value={managedBy} onChange={(e) => setManagedBy(e.target.value)}>
                <option value="">Decide later</option>
                {team.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.role}</option>)}
              </select>
            </label>

            <div className="stack" style={{ '--gap': '8px' }}>
              <span className="label-caps">How to connect</span>
              <Option id="oneClick" title={`Sign in with ${p.name}`} disabled={!w.oneClick}
                tag={w.oneClick ? <span className="pill tone-accent">Easiest</span> : <span className="pill tone-gray">Coming soon</span>}
                desc={w.oneClick ? `Sign in on ${p.name}’s site and approve access. Takes about a minute.` : `We’re waiting on ${p.name} to approve our app. ${w.keys ? 'Use your own keys' : 'Post through your browser'} to start today.`} />
              {w.keys && (
                <Option id="keys" title="Use your own keys"
                  tag={!w.oneClick && <span className="pill tone-blue">Start today</span>}
                  desc={`Create a free developer app on ${p.name} and paste its keys here. ${w.keys.time ? w.keys.time + '.' : ''}`} />
              )}
              {w.browser && (
                <Option id="browser" title="Post through your browser"
                  tag={!w.oneClick && !w.keys ? <span className="pill tone-purple">Start today</span> : <span className="pill tone-gray">No setup</span>}
                  desc={`The browser agent uses the ${p.name} account you’re logged into on your computer. Every post waits for your OK.`} />
              )}
            </div>

            <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={next}>{method === 'keys' ? 'Next: add keys' : method === 'browser' ? 'Next' : `Continue to ${p.name}`}<Icon name="arrow" size={16} /></button>
            </div>
          </>
        )}

        {step === 'browser' && w.browser && (
          <div className="stack" style={{ '--gap': '14px' }}>
            <div className="small" style={{ background: 'var(--warn-soft)', color: 'var(--warn-ink)', borderRadius: 10, padding: '10px 12px', lineHeight: 1.5 }}>
              {w.browser.note} If {p.name} decides your account is automated, it may limit it. Every post still waits for your OK, and “Ask me before anything is posted” stays on.
            </div>
            {blockers.length > 0 ? (
              <div className="soft-box stack" style={{ '--gap': '6px' }}>
                <span className="small" style={{ fontWeight: 600 }}>First, on the Browser agent page:</span>
                <ul className="small ink2" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
                <Link to="agent" className="btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={onClose}>Open Browser agent</Link>
              </div>
            ) : (
              <div className="soft-box small ink2">✓ The helper app is online and you’re logged in to {p.name}.</div>
            )}
            <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn" onClick={() => setStep('setup')}>Back</button>
              <button type="button" className="btn btn-primary" disabled={blockers.length > 0}
                onClick={() => onDone({ account: 'Your logged-in account', ...settings, askFirst: true, method: 'browser', since: today })}>Connect through my browser</button>
            </div>
          </div>
        )}

        {step === 'keys' && w.keys && (
          <KeysForm guide={w.keys} platformName={p.name} busy={busy} error={error}
            submitLabel={replacing ? 'Test & save keys' : 'Test & connect'}
            onBack={replacing ? null : () => setStep('setup')} onSubmit={submitKeys} />
        )}

        {step === 'signin' && (
          <form className="stack" style={{ '--gap': '14px' }}
            onSubmit={(e) => { e.preventDefault(); onDone({ account: account.trim() || '[Business name]', ...settings, method: 'oneClick', since: today }); }}>
            <div className="soft-box small ink2" style={{ lineHeight: 1.5 }}>
              <strong>Sample mode.</strong> With a backend connected, this is where {p.name}’s sign-in window opens. For now, type the account name to pretend it worked.
            </div>
            <div className="field">
              <label htmlFor="cd-acc">{p.name} account or page name</label>
              <input id="cd-acc" className="input" placeholder="@yourbusiness" value={account} onChange={(e) => setAccount(e.target.value)} />
            </div>
            <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn" onClick={() => setStep('setup')}>Back</button>
              <button type="submit" className="btn btn-primary">Finish connecting</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
