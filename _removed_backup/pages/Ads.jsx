import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { Link } from '../router.jsx';
import * as api from '../api/client.js';
import { ADS_PLATFORMS, AD_ASK_FIRST } from '../data/mockData.js';
import { ADS_KEYS } from '../data/platformKeys.js';
import { ONE_CLICK_READY } from '../config.js';
import { Icon, PageHeader, Toggle } from '../components/ui.jsx';
import KeysForm from '../components/KeysForm.jsx';

const byId = Object.fromEntries(ADS_PLATFORMS.map((p) => [p.id, p]));
const money = (n) => `$${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

function ways(id) {
  const keys = ADS_KEYS[id] || { support: 'no' };
  return { oneClick: !!ONE_CLICK_READY[id], keys: keys.support !== 'no' ? keys : null, why: keys.why };
}

function Mark({ p, size = 40 }) {
  return <span aria-hidden="true" className={`avatar tone-${p.tone}`} style={{ width: size, height: size, borderRadius: size / 4, fontSize: size * 0.36 }}>{p.short}</span>;
}

function Availability({ id }) {
  const w = ways(id);
  if (w.oneClick) return <span className="pill tone-accent">One-click connect</span>;
  if (w.keys?.support === 'yes') return <span className="pill tone-blue">Use your own keys</span>;
  if (w.keys) return <span className="pill tone-warn">Own keys, with limits</span>;
  return <span className="pill tone-gray">Coming soon</span>;
}

export default function Ads({ route }) {
  const { state, actions } = useStore();
  const { adAccounts, campaigns, team, pausedAll } = state;
  const [connecting, setConnecting] = useState(null);
  const [confirmPause, setConfirmPause] = useState(false);
  const [notice, setNotice] = useState('');
  const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(''), 4000); };

  useEffect(() => {
    const want = route?.query.get('connect');
    if (want && byId[want] && !adAccounts[want]) setConnecting({ id: want });
    const back = route?.query.get('connected');
    if (back && byId[back]) {
      api.getAdAccounts().then((all) => Object.entries(all).forEach(([id, acc]) => actions.connectAds(id, acc))).catch(console.error);
      flash(`${byId[back].name} is connected.`);
    }
  }, [route?.query.toString()]); // eslint-disable-line react-hooks/exhaustive-deps

  const connected = ADS_PLATFORMS.filter((p) => adAccounts[p.id]);
  const available = ADS_PLATFORMS.filter((p) => !adAccounts[p.id]);
  const running = campaigns.filter((c) => c.status === 'active');
  const spent = connected.reduce((n, p) => n + (adAccounts[p.id].spent || 0), 0);
  const cap = connected.reduce((n, p) => n + (adAccounts[p.id].monthlyCap || 0), 0);
  const hasAdsRole = team.some((m) => m.roleId === 'ads');

  return (
    <>
      <PageHeader title="Ads" sub="Connect your ad accounts so your AI team can run, test and tune your paid ads. Every account has a hard monthly cap, and nothing that spends more goes live without your OK.">
        {running.length > 0 && (
          <button type="button" className="btn btn-text-danger" style={{ borderColor: '#E9B8B3', background: 'var(--danger-soft)' }} onClick={() => setConfirmPause(true)}>
            <Icon name="pause" size={16} />Pause all ads
          </button>
        )}
      </PageHeader>

      <div role="status" aria-live="polite" className={notice ? 'pill tone-accent' : 'sr-only'} style={notice ? { alignSelf: 'flex-start', fontSize: 13, padding: '8px 14px' } : undefined}>
        {notice && <Icon name="check" size={14} strokeWidth={3} />}{notice}
      </div>

      {pausedAll && running.length > 0 && (
        <div role="alert" className="card card-pad inline between" style={{ borderColor: '#E9B8B3', background: 'var(--danger-soft)' }}>
          <span className="small" style={{ color: 'var(--danger-ink)', lineHeight: 1.5 }}>
            <strong>Your AI team is paused, but {running.length} ad campaign{running.length > 1 ? 's are' : ' is'} still running and spending.</strong> Pausing the team doesn’t stop ads on Google or Meta.
          </span>
          <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmPause(true)}>Pause all ads too</button>
        </div>
      )}

      {!hasAdsRole && connected.length > 0 && (
        <div className="card card-pad inline between">
          <span className="small ink2">No one on your team runs ads yet. A <strong>Paid Ads Manager</strong> builds campaigns, tests ad copy and moves budget to what works, always within your cap.</span>
          <Link to="hire" className="btn btn-sm btn-primary">Hire a Paid Ads Manager</Link>
        </div>
      )}

      {connected.length > 0 && (
        <section aria-label="Spend this month" className="grid-auto" style={{ '--min': '200px', gap: 16 }}>
          <Stat label="Spent this month" value={money(spent)} note={`of ${money(cap)} total cap`} pct={cap ? (spent / cap) * 100 : 0} />
          <Stat label="Campaigns running" value={running.length} note={`${campaigns.length - running.length} paused`} />
          <Stat label="Results this month" value={campaigns.reduce((n, c) => n + (c.results || 0), 0)} note="Leads, calls and bookings" />
          <Stat label="Avg. cost per result" value={money(campaigns.reduce((n, c) => n + c.spent, 0) / Math.max(1, campaigns.reduce((n, c) => n + (c.results || 0), 0)))} note="Across all campaigns" />
        </section>
      )}

      {connected.length > 0 && (
        <section aria-labelledby="acc-h" className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head"><h2 id="acc-h" className="h2">Ad accounts</h2><span className="small muted">Caps and rules apply to everyone on your AI team</span></div>
          {connected.map((p) => (
            <AccountRow key={p.id} p={p} acc={adAccounts[p.id]} team={team}
              onChange={(c) => actions.updateAds(p.id, c)} onReplaceKeys={() => setConnecting({ id: p.id })}
              onDisconnect={() => { actions.disconnectAds(p.id); flash(`${p.name} was disconnected. Campaigns already running on ${p.name} keep running until you pause them there.`); }} />
          ))}
        </section>
      )}

      {campaigns.length > 0 && (
        <section aria-labelledby="camp-h" className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head"><h2 id="camp-h" className="h2">Campaigns</h2><span className="small muted">Pausing is always allowed and takes effect right away</span></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Campaign</th><th>Runs on</th><th>Status</th><th>Daily budget</th><th>Spent this month</th><th>Results</th><th>Cost / result</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {campaigns.map((c) => (
                  <tr key={c.id}>
                    <td><div className="stack" style={{ '--gap': '2px' }}><strong>{c.name}</strong><span className="tiny muted">{byId[c.platform]?.name}</span></div></td>
                    <td className="small">{c.where}</td>
                    <td><span className={`pill tone-${c.status === 'active' ? 'accent' : 'gray'}`}><span className="dot" />{c.status === 'active' ? 'Running' : 'Paused'}</span></td>
                    <td className="small">{money(c.daily)}</td>
                    <td className="small">{money(c.spent)}</td>
                    <td className="small">{c.results}</td>
                    <td className="small">{c.results ? money(c.spent / c.results) : '—'}</td>
                    <td>
                      {c.status === 'active'
                        ? <button type="button" className="btn btn-sm" onClick={() => actions.setCampaignStatus(c.id, 'paused')}><Icon name="pause" size={14} />Pause</button>
                        : <button type="button" className="btn btn-sm" onClick={() => actions.setCampaignStatus(c.id, 'active')}><Icon name="play" size={14} />Resume</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {available.length > 0 && (
        <section aria-labelledby="av-h" className="stack" style={{ '--gap': '14px' }}>
          <h2 id="av-h" className="h2">{connected.length ? 'Add another ad platform' : 'Connect an ad platform'}</h2>
          <div className="grid-auto" style={{ '--min': '280px', gap: 16 }}>
            {available.map((p) => {
              const w = ways(p.id);
              return (
                <article key={p.id} className="card stack" style={{ padding: 18, '--gap': '12px' }}>
                  <div className="inline" style={{ flexWrap: 'nowrap', gap: 12 }}>
                    <Mark p={p} />
                    <div className="stack grow" style={{ '--gap': '2px' }}><span className="h3">{p.name}</span><span className="tiny muted">{p.covers}</span></div>
                  </div>
                  <span className="small ink2" style={{ lineHeight: 1.45, flex: 1 }}>{p.needs}</span>
                  {!w.oneClick && !w.keys && <span className="tiny muted" style={{ lineHeight: 1.45 }}>{w.why} We’re waiting on their approval.</span>}
                  <div className="inline between">
                    <Availability id={p.id} />
                    {w.oneClick || w.keys
                      ? <button type="button" className="btn btn-sm" style={{ color: 'var(--accent)', borderColor: 'var(--accent)' }} onClick={() => setConnecting({ id: p.id })}>Connect</button>
                      : <button type="button" className="btn btn-sm" disabled>Coming soon</button>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {connecting && (
        <ConnectDialog p={byId[connecting.id]} team={team} existing={adAccounts[connecting.id]} onClose={() => setConnecting(null)}
          onDone={(acc) => { actions.connectAds(connecting.id, acc); flash(`${byId[connecting.id].name} is connected with a ${money(acc.monthlyCap)} monthly cap.`); setConnecting(null); }} />
      )}

      {confirmPause && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setConfirmPause(false); }}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="pa-h" className="modal stack" style={{ '--gap': '16px', maxWidth: 440 }}>
            <h2 id="pa-h" style={{ font: '600 22px var(--display)' }}>Pause all {running.length} running campaigns?</h2>
            <p className="ink2" style={{ lineHeight: 1.5 }}>They stop spending right away on every connected ad platform. You can resume each one later.</p>
            <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn" autoFocus onClick={() => setConfirmPause(false)}>Cancel</button>
              <button type="button" className="btn btn-danger" onClick={() => { actions.pauseAllAds(); setConfirmPause(false); flash('All ads are paused.'); }}>Pause all ads</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Stat({ label, value, note, pct }) {
  return (
    <div className="card card-pad stack" style={{ '--gap': '6px' }}>
      <span className="small muted" style={{ fontWeight: 500 }}>{label}</span>
      <span className="display-num">{value}</span>
      {pct != null && <div className="progress"><div style={{ width: `${Math.min(100, pct)}%`, background: pct >= 90 ? 'var(--danger)' : undefined }} /></div>}
      {note && <span className="small ink2">{note}</span>}
    </div>
  );
}

function RulesFields({ value, onChange, team }) {
  return (
    <>
      <div className="row" style={{ gap: 16 }}>
        <label className="field" style={{ flex: '1 1 160px' }}>
          <span className="field-label">Monthly spending cap</span>
          <span className="inline" style={{ gap: 6, flexWrap: 'nowrap' }}>
            <span className="muted">$</span>
            <input type="number" min={0} step={50} className="input" value={value.monthlyCap ?? ''}
              onChange={(e) => onChange({ monthlyCap: e.target.value === '' ? '' : Math.max(0, Number(e.target.value)) })} />
          </span>
          <span className="tiny muted">Ads stop when this is reached.</span>
        </label>
        <label className="field" style={{ flex: '1 1 160px' }}>
          <span className="field-label">Budget changes without asking</span>
          <span className="inline" style={{ gap: 6, flexWrap: 'nowrap' }}>
            <span className="muted">±</span>
            <input type="number" min={0} max={100} className="input" value={value.maxChangePct}
              onChange={(e) => onChange({ maxChangePct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })} />
            <span className="muted">%</span>
          </span>
          <span className="tiny muted">Moving budget between campaigns, never above the cap.</span>
        </label>
      </div>
      <div className="stack" style={{ '--gap': '4px' }}>
        <span className="label-caps">Ask me first before</span>
        {Object.entries(AD_ASK_FIRST).map(([k, label]) => (
          <span key={k} className="inline small" style={{ gap: 4 }}>
            <Toggle checked={!!value.askFirst[k]} label={`Ask first: ${label}`} onChange={(v) => onChange({ askFirst: { ...value.askFirst, [k]: v } })} />{label}
          </span>
        ))}
        <span className="tiny muted">Pausing ads and lowering budgets never need your OK, since they save money.</span>
      </div>
      <label className="field">
        <span className="field-label">Who runs these ads</span>
        <select className="select" value={value.managedBy || ''} onChange={(e) => onChange({ managedBy: e.target.value || null })}>
          <option value="">No one yet</option>
          {team.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.role}</option>)}
        </select>
      </label>
    </>
  );
}

function AccountRow({ p, acc, team, onChange, onReplaceKeys, onDisconnect }) {
  const [open, setOpen] = useState(false);
  const pct = acc.monthlyCap ? (acc.spent / acc.monthlyCap) * 100 : 0;
  const manager = team.find((m) => m.id === acc.managedBy);
  return (
    <div style={{ borderBottom: '1px solid var(--border-soft)' }}>
      <div className="card-row" style={{ borderBottom: 'none' }}>
        <Mark p={p} />
        <div className="stack grow" style={{ '--gap': '2px', flex: '1 1 200px' }}>
          <span className="h3">{p.name}</span>
          <span className="tiny muted">{acc.account}{acc.since ? ` · connected ${acc.since}` : ''}{acc.method === 'keys' ? ' · your own keys' : ''}</span>
        </div>
        <div className="stack" style={{ '--gap': '6px', flex: '2 1 260px' }}>
          <span className="inline between small"><span>{money(acc.spent)} of {money(acc.monthlyCap)} this month</span><span className="muted">{manager ? `Run by ${manager.name}` : 'No one assigned'}</span></span>
          <div className="progress"><div style={{ width: `${Math.min(100, pct)}%`, background: pct >= 90 ? 'var(--danger)' : undefined }} /></div>
        </div>
        <button type="button" className="btn btn-sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Done' : 'Limits & settings'}</button>
      </div>
      {open && (
        <div className="stack" style={{ padding: '4px 24px 22px 76px', '--gap': '16px', maxWidth: 760 }}>
          <RulesFields value={acc} team={team} onChange={(c) => onChange(c.monthlyCap === '' ? { ...c, monthlyCap: 0 } : c)} />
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
  const [step, setStep] = useState(replacing ? 'keys' : 'setup');
  const [method, setMethod] = useState(w.oneClick ? 'oneClick' : 'keys');
  const [rules, setRules] = useState({
    monthlyCap: existing?.monthlyCap ?? '', maxChangePct: existing?.maxChangePct ?? 20,
    askFirst: existing?.askFirst || Object.fromEntries(Object.keys(AD_ASK_FIRST).map((k) => [k, true])),
    managedBy: existing?.managedBy ?? (team.find((m) => m.roleId === 'ads')?.id || null),
  });
  const [account, setAccount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);
  const capOk = Number(rules.monthlyCap) > 0;

  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.querySelector('input, select')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const settings = { ...rules, monthlyCap: Number(rules.monthlyCap) };
  const finish = (acc, m) => onDone({ ...settings, spent: existing?.spent || 0, since: existing?.since || today, method: m, account: acc });

  const next = () => {
    if (method === 'keys') return setStep('keys');
    const url = api.adsConnectUrl(p.id, settings);
    if (url) { window.location.href = url; return; }
    setStep('signin');
  };

  const submitKeys = async (keys) => {
    setBusy(true); setError('');
    try {
      const res = await api.connectAdsWithKeys(p.id, { keys, ...settings });
      if (res?.redirectUrl) { window.location.href = res.redirectUrl; return; }
      finish(res?.account || existing?.account || '[Business name]', 'keys');
    } catch {
      setError(`${p.name} didn’t accept those keys. Check each one was copied in full, with no extra spaces.`);
    }
    setBusy(false);
  };

  const Option = ({ id, title, desc, disabled, tag }) => (
    <label className="card inline" style={{ padding: 14, gap: 12, flexWrap: 'nowrap', alignItems: 'flex-start', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.55 : 1, borderColor: method === id ? 'var(--accent)' : undefined, background: method === id ? 'var(--accent-soft)' : undefined }}>
      <input type="radio" name="ads-method" checked={method === id} disabled={disabled} onChange={() => setMethod(id)} style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--accent)' }} />
      <span className="stack" style={{ '--gap': '2px' }}>
        <span className="inline" style={{ gap: 8 }}><strong>{title}</strong>{tag}</span>
        <span className="small muted" style={{ lineHeight: 1.45 }}>{desc}</span>
      </span>
    </label>
  );

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="ad-h" className="modal stack" style={{ '--gap': '18px', maxWidth: 580 }}>
        <div className="inline between" style={{ flexWrap: 'nowrap' }}>
          <div className="inline" style={{ gap: 12, flexWrap: 'nowrap' }}>
            <Mark p={p} size={44} />
            <div className="stack" style={{ '--gap': '0px' }}>
              <h2 id="ad-h" style={{ font: '600 22px var(--display)' }}>{replacing ? `Replace ${p.name} keys` : `Connect ${p.name}`}</h2>
              <span className="tiny muted">{p.covers}</span>
            </div>
          </div>
          <button type="button" className="btn btn-sm btn-ghost" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>

        {step === 'setup' && (
          <>
            <div className="soft-box small ink2" style={{ lineHeight: 1.5 }}><strong>Before you start:</strong> {p.needs}</div>
            <RulesFields value={rules} team={team} onChange={(c) => setRules({ ...rules, ...c })} />
            <div className="stack" style={{ '--gap': '8px' }}>
              <span className="label-caps">How to connect</span>
              <Option id="oneClick" title={`Sign in with ${p.name}`} disabled={!w.oneClick}
                tag={w.oneClick ? <span className="pill tone-accent">Easiest</span> : <span className="pill tone-gray">Coming soon</span>}
                desc={w.oneClick ? `Sign in on ${p.name}’s site and approve access.` : `We’re waiting on ${p.name} to approve our app. Use your own keys to start sooner.`} />
              {w.keys && (
                <Option id="keys" title="Use your own keys" tag={!w.oneClick && <span className="pill tone-blue">Start sooner</span>}
                  desc={`Create your own developer access on ${p.name} and paste the keys here. ${w.keys.time}.`} />
              )}
            </div>
            {!capOk && <span className="tiny" style={{ color: 'var(--danger-ink)', textAlign: 'right' }}>Set a monthly spending cap to continue.</span>}
            <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={!capOk} onClick={next}>{method === 'keys' ? 'Next: add keys' : `Continue to ${p.name}`}<Icon name="arrow" size={16} /></button>
            </div>
          </>
        )}

        {step === 'keys' && w.keys && (
          <KeysForm guide={w.keys} platformName={p.name} busy={busy} error={error}
            submitLabel={replacing ? 'Test & save keys' : 'Test & connect'}
            onBack={replacing ? null : () => setStep('setup')} onSubmit={submitKeys} />
        )}

        {step === 'signin' && (
          <form className="stack" style={{ '--gap': '14px' }} onSubmit={(e) => { e.preventDefault(); finish(account.trim() || '[Business name]', 'oneClick'); }}>
            <div className="soft-box small ink2" style={{ lineHeight: 1.5 }}>
              <strong>Sample mode.</strong> With a backend connected, this is where {p.name}’s sign-in window opens. For now, type the ad account name to pretend it worked.
            </div>
            <div className="field"><label htmlFor="ad-acc">Ad account name or ID</label><input id="ad-acc" className="input" value={account} onChange={(e) => setAccount(e.target.value)} /></div>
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
