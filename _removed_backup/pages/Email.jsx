import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import * as api from '../api/client.js';
import { EMAIL_ABILITIES, EMAIL_PROVIDERS, SEND_MODES } from '../data/mockData.js';
import { GMAIL_APP_PASSWORD_STEPS, MICROSOFT_APP } from '../data/platformKeys.js';
import { ONE_CLICK_READY } from '../config.js';
import { Avatar, Chips, Icon, PageHeader, Toggle } from '../components/ui.jsx';
import KeysForm from '../components/KeysForm.jsx';

// Ways to connect each provider. oneClick needs our app approved (see src/config.js).
const METHODS = {
  google: [
    { id: 'oneClick', title: 'Sign in with Google', ready: ONE_CLICK_READY.google_email, desc: 'Sign in on Google’s page and approve access. About a minute.', wait: 'We’re waiting on Google to approve our app. Use an app password to start today.' },
    { id: 'appPassword', title: 'Use a Google app password', ready: true, desc: 'Make a 16-letter app password in your Google account and paste it here. About 5 minutes.' },
  ],
  microsoft: [
    { id: 'oneClick', title: 'Sign in with Microsoft', ready: ONE_CLICK_READY.microsoft_email && api.usingMockData, desc: 'Sign in on Microsoft’s page and approve access. Your IT admin may need to OK it once.', wait: 'Not built in the live server yet. For now, use “Other email (IMAP / SMTP)” if your Microsoft account allows it.' },
    { id: 'ownApp', title: 'Use your own Microsoft app', ready: api.usingMockData, desc: 'Your Microsoft 365 admin creates an app in Microsoft Entra and pastes its keys here. About 15 minutes.', wait: 'Not built in the live server yet.' },
  ],
};
const METHOD_LABEL = { oneClick: 'one-click sign-in', appPassword: 'app password', ownApp: 'your own Microsoft app', server: 'server settings' };

const providerById = Object.fromEntries(EMAIL_PROVIDERS.map((p) => [p.id, p]));
const modeById = Object.fromEntries(SEND_MODES.map((m) => [m.id, m]));

// Common server settings for "Other email". Values can be edited after picking.
const IMAP_PRESETS = [
  { id: 'custom', name: 'My provider isn’t listed', imapHost: '', imapPort: 993, smtpHost: '', smtpPort: 465 },
  { id: 'gmail', name: 'Gmail / Google Workspace', imapHost: 'imap.gmail.com', imapPort: 993, smtpHost: 'smtp.gmail.com', smtpPort: 465, appPw: true },
  { id: 'yahoo', name: 'Yahoo Mail', imapHost: 'imap.mail.yahoo.com', imapPort: 993, smtpHost: 'smtp.mail.yahoo.com', smtpPort: 465, appPw: true },
  { id: 'icloud', name: 'iCloud Mail', imapHost: 'imap.mail.me.com', imapPort: 993, smtpHost: 'smtp.mail.me.com', smtpPort: 587, appPw: true },
  { id: 'zoho', name: 'Zoho Mail', imapHost: 'imap.zoho.com', imapPort: 993, smtpHost: 'smtp.zoho.com', smtpPort: 465 },
  { id: 'godaddy', name: 'GoDaddy Email', imapHost: 'imap.secureserver.net', imapPort: 993, smtpHost: 'smtpout.secureserver.net', smtpPort: 465 },
];

const STATUS = {
  'needs-you': { label: 'Draft needs your OK', tone: 'warn' },
  drafting: { label: 'AI is working on it', tone: 'blue' },
  replied: { label: 'Done', tone: 'accent' },
  'handed-off': { label: 'Handed to you', tone: 'purple' },
  'no-reply': { label: 'No reply needed', tone: 'gray' },
};
const statusOf = (s) => STATUS[s] || { label: s, tone: 'gray' };
const FILTERS = { All: null, 'Needs you': 'needs-you', 'In progress': 'drafting', Done: 'replied', 'Handed to you': 'handed-off', 'No reply needed': 'no-reply' };

function Mark({ p, size = 40 }) {
  return <span aria-hidden="true" className={`avatar tone-${p.tone}`} style={{ width: size, height: size, borderRadius: size / 4, fontSize: size * 0.4 }}>{p.short}</span>;
}

function Check({ checked, onChange, children }) {
  return (
    <label className="inline small" style={{ gap: 10, minHeight: 32 }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />
      {children}
    </label>
  );
}

export default function Email({ route }) {
  const { state, actions } = useStore();
  const { mailboxes, emails, team } = state;
  const [connecting, setConnecting] = useState(false);
  const [notice, setNotice] = useState('');
  const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(''), 4000); };

  // Back from Google / Microsoft sign-in:  #/email?connected=1
  useEffect(() => {
    if (!route?.query.get('connected')) return;
    api.getMailboxes().then((list) => list.forEach((m) => {
      if (!state.mailboxes.some((x) => x.id === m.id)) actions.addMailbox(m);
    })).catch(console.error);
    flash('Mailbox connected.');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const waiting = emails.filter((e) => e.status === 'needs-you').length;
  const [checking, setChecking] = useState(false);
  const checkNow = async () => {
    setChecking(true);
    try {
      const r = await actions.checkEmailNow();
      const added = (r?.results || []).reduce((n, x) => n + (x.added || 0), 0);
      const errs = (r?.results || []).filter((x) => x.error);
      flash(errs.length ? `Couldn’t check ${errs[0].address}: ${errs[0].error}` : added ? `${added} new email${added > 1 ? 's' : ''}. Bonsai is reading them now.` : 'No new email.');
    } catch (e) { flash(`Couldn’t check email: ${e.message}`); }
    setChecking(false);
  };

  return (
    <>
      <PageHeader title="Email" sub="Connect your business email so your AI team can read, draft and send emails for you. You choose who can use each mailbox and what needs your OK first.">
        {!api.usingMockData && mailboxes.length > 0 && <button type="button" className="btn" disabled={checking} onClick={checkNow}>{checking ? 'Checking…' : 'Check for new email'}</button>}
        <button type="button" className="btn btn-primary" onClick={() => setConnecting(true)}><Icon name="plus" size={16} strokeWidth={2.5} />Connect a mailbox</button>
      </PageHeader>

      {!api.usingMockData && (
        <div className="inline small" style={{ gap: 8 }}>
          <span className="pill tone-accent"><span className="dot" />Live</span>
          <span className="ink2">Real email. Bonsai {state.bonsaiOnline === false ? <strong style={{ color: 'var(--danger-ink)' }}>is offline (start your models)</strong> : 'reads every new email and drafts a reply'}. Nothing is sent until you approve it.</span>
        </div>
      )}

      <div role="status" aria-live="polite" className={notice ? 'pill tone-accent' : 'sr-only'} style={notice ? { alignSelf: 'flex-start', fontSize: 13, padding: '8px 14px' } : undefined}>
        {notice && <Icon name="check" size={14} strokeWidth={3} />}{notice}
      </div>

      <section aria-labelledby="mb-h" className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head"><h2 id="mb-h" className="h2">Mailboxes ({mailboxes.length})</h2><span className="small muted">Each one can have its own people and rules</span></div>
        {mailboxes.length === 0 && (
          <div className="empty">
            <Icon name="mail" size={36} color="var(--accent)" />
            <span className="h3">No mailboxes connected yet</span>
            <span className="small muted">Connect Gmail, Outlook or any other email to get started.</span>
            <button type="button" className="btn btn-primary" onClick={() => setConnecting(true)}>Connect a mailbox</button>
          </div>
        )}
        {mailboxes.map((m) => (
          <MailboxRow key={m.id} mb={m} team={team} onChange={(c) => actions.updateMailbox(m.id, c)}
            onRemove={() => { actions.removeMailbox(m.id); flash(`${m.address} was disconnected. Your AI team can no longer read or send from it.`); }} />
        ))}
      </section>

      {mailboxes.length > 0 && <Inbox waiting={waiting} />}

      {connecting && (
        <ConnectDialog team={team} onClose={() => setConnecting(false)}
          onDone={(mb) => { actions.addMailbox(mb); setConnecting(false); flash(`${mb.address} is connected.`); }} />
      )}
    </>
  );
}

function MailboxRow({ mb, team, onChange, onRemove }) {
  const [open, setOpen] = useState(false);
  const p = providerById[mb.provider];
  const names = mb.members.map((id) => team.find((t) => t.id === id)?.name).filter(Boolean);
  const can = Object.keys(EMAIL_ABILITIES).filter((k) => mb.perms[k]);
  const toggleMember = (id, on) => onChange({ members: on ? [...mb.members, id] : mb.members.filter((x) => x !== id) });

  return (
    <div style={{ borderBottom: '1px solid var(--border-soft)' }}>
      <div className="card-row" style={{ borderBottom: 'none' }}>
        <Mark p={p} />
        <div className="stack grow" style={{ '--gap': '2px', flex: '1 1 220px', minWidth: 0 }}>
          <span className="h3" style={{ overflowWrap: 'anywhere' }}>{mb.address}</span>
          <span className="tiny muted">{p.name}{mb.since ? ` · connected ${mb.since}` : ''}{mb.method && mb.method !== 'oneClick' ? ` · ${METHOD_LABEL[mb.method]}` : ''}</span>
        </div>
        <div className="stack" style={{ '--gap': '2px', flex: '2 1 260px' }}>
          <span className="small">{names.length ? `Used by ${names.join(', ')}` : 'No one has access yet'}</span>
          <span className="tiny muted">{can.map((k) => EMAIL_ABILITIES[k]).join(' · ') || 'No permissions'} · Sending: {modeById[mb.sendMode]?.label}{mb.lastSync ? ` · checked ${mb.lastSync}` : ''}</span>
          {mb.status === 'error' && <span className="tiny" style={{ color: 'var(--danger-ink)' }}>⚠ {mb.error}</span>}
        </div>
        {mb.status === 'error'
          ? <span className="pill tone-danger"><span className="dot" />Problem</span>
          : <span className="pill tone-accent"><span className="dot" />Connected</span>}
        <button type="button" className="btn btn-sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Done' : 'Settings'}</button>
      </div>

      {open && (
        <div className="row" style={{ padding: '4px 24px 22px 76px', gap: 28 }}>
          <div className="stack" style={{ flex: '1 1 220px', '--gap': '4px' }}>
            <span className="label-caps">Who can use it</span>
            {team.map((t) => <Check key={t.id} checked={mb.members.includes(t.id)} onChange={(v) => toggleMember(t.id, v)}>{t.name} · <span className="muted">{t.role}</span></Check>)}
          </div>
          <div className="stack" style={{ flex: '1 1 220px', '--gap': '4px' }}>
            <span className="label-caps">What they can do</span>
            {Object.entries(EMAIL_ABILITIES).map(([k, label]) => (
              <span key={k} className="inline small" style={{ gap: 4 }}>
                <Toggle checked={!!mb.perms[k]} label={`${mb.address}: ${label}`} onChange={(v) => onChange({ perms: { ...mb.perms, [k]: v } })} />{label}
              </span>
            ))}
          </div>
          <div className="stack" style={{ flex: '2 1 300px', '--gap': '14px' }}>
            <div className="stack" style={{ '--gap': '6px' }}>
              <span className="label-caps">Sending</span>
              <div role="group" aria-label="Sending rule" className="seg" style={{ alignSelf: 'flex-start' }}>
                {SEND_MODES.map((s) => <button key={s.id} type="button" aria-pressed={mb.sendMode === s.id} disabled={!mb.perms.send} onClick={() => onChange({ sendMode: s.id })}>{s.label}</button>)}
              </div>
              <span className="tiny muted">{mb.perms.send ? modeById[mb.sendMode]?.desc : 'Sending is off. Your team can only write drafts for you to send yourself.'}</span>
            </div>
            <label className="inline small" style={{ gap: 8 }}>
              <span style={{ fontWeight: 600 }}>Send at most</span>
              <input type="number" min={1} max={2000} className="input" style={{ width: 90, minHeight: 36 }} value={mb.dailyLimit}
                onChange={(e) => onChange({ dailyLimit: Math.max(1, Number(e.target.value) || 1) })} />
              <span className="muted">emails a day</span>
            </label>
            <label className="field">
              <span className="field-label">Signature</span>
              <textarea className="textarea" rows={3} value={mb.signature} onChange={(e) => onChange({ signature: e.target.value })} />
            </label>
          </div>
          <button type="button" className="btn btn-sm btn-ghost btn-text-danger" style={{ flexBasis: '100%', justifyContent: 'flex-start', paddingLeft: 0 }} onClick={onRemove}>Disconnect {mb.address}</button>
        </div>
      )}
    </div>
  );
}

function Inbox({ waiting }) {
  const { state, actions } = useStore();
  const { emails, mailboxes, team } = state;
  const [filter, setFilter] = useState(waiting ? 'Needs you' : 'All');
  const [box, setBox] = useState('all');
  const list = emails.filter((e) => (box === 'all' || e.mailbox === box) && (!FILTERS[filter] || e.status === FILTERS[filter]));
  const [selected, setSelected] = useState(list[0]?.id);
  const sel = list.find((e) => e.id === selected) || list[0];
  const [text, setText] = useState('');
  const [checked, setChecked] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  useEffect(() => { setText(sel?.draft || ''); setChecked(false); setSendError(''); }, [sel?.id, sel?.draft]);
  const risky = !!sel?.flags?.length;
  const send = async () => {
    setSending(true); setSendError('');
    try { await actions.sendEmailDraft(sel.id, text, checked); }
    catch (e) { setSendError(e.message); }
    setSending(false);
  };
  const who = (id) => team.find((t) => t.id === id);
  const mbOf = (e) => mailboxes.find((m) => m.id === e.mailbox);

  return (
    <section aria-labelledby="inbox-h" className="stack" style={{ '--gap': '14px' }}>
      <div className="inline between">
        <h2 id="inbox-h" className="h2">What your team is doing with email</h2>
        {mailboxes.length > 1 && (
          <select className="select" style={{ width: 'auto', minHeight: 36 }} aria-label="Mailbox" value={box} onChange={(e) => setBox(e.target.value)}>
            <option value="all">All mailboxes</option>
            {mailboxes.map((m) => <option key={m.id} value={m.id}>{m.address}</option>)}
          </select>
        )}
      </div>
      <Chips small label="Show" value={filter} onChange={setFilter} options={Object.keys(FILTERS).map((f) => f)} />

      {!sel ? (
        <div className="card empty"><Icon name="check" size={36} color="var(--accent)" /><span className="h3">Nothing here</span><span className="small muted">Try another filter.</span></div>
      ) : (
        <div className="row">
          <div className="card" style={{ flex: '1 1 320px', minWidth: 0, overflow: 'hidden' }}>
            {list.map((e) => (
              <button key={e.id} type="button" className="list-btn" aria-pressed={e.id === sel.id} onClick={() => setSelected(e.id)}>
                <span className="inline between tiny muted" style={{ width: '100%', fontWeight: 600 }}><span>{e.from}</span><span>{e.time}</span></span>
                <span style={{ fontWeight: 600 }}>{e.subject}</span>
                <span className="inline" style={{ gap: 6 }}>
                  <span className={`pill tone-${statusOf(e.status).tone}`}>{statusOf(e.status).label}</span>
                  <span className="tiny muted">{who(e.handledBy)?.name}</span>
                </span>
              </button>
            ))}
          </div>

          <article aria-labelledby="em-h" className="card stack" style={{ flex: '2 1 480px', minWidth: 0, padding: 24, '--gap': '18px' }}>
            <div className="stack" style={{ '--gap': '4px' }}>
              <span className="small muted">From {sel.from} &lt;{sel.fromAddr}&gt; · to {mbOf(sel)?.address} · {sel.time}</span>
              <h3 id="em-h" style={{ font: '600 22px var(--display)' }}>{sel.subject}</h3>
            </div>
            <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 16, lineHeight: 1.6, whiteSpace: 'pre-line' }}>{sel.body}</div>

            <div className="inline" style={{ gap: 10 }}>
              {who(sel.handledBy) && <Avatar person={who(sel.handledBy)} size={30} />}
              <span className="small"><strong>{who(sel.handledBy)?.name}</strong> · {statusOf(sel.status).label}</span>
              {sel.note && <span className="small muted">— {sel.note}</span>}
            </div>

            {sel.status === 'needs-you' && (
              <div className="stack" style={{ '--gap': '10px' }}>
                {sel.why && (
                  <div className="small" style={risky
                    ? { background: 'var(--danger-soft)', color: 'var(--danger-ink)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 12px', lineHeight: 1.5 }
                    : { background: 'var(--bg)', borderRadius: 10, padding: '10px 12px' }}>
                    <strong>{risky ? 'Careful:' : 'Why it’s waiting:'}</strong> {sel.why.replace(/^⚠\s*/, '')}
                  </div>
                )}
                {/\[[^\]]+\]/.test(text) && <div className="small" style={{ background: 'var(--warn-soft)', color: 'var(--warn-ink)', borderRadius: 10, padding: '10px 12px' }}>Fill in the [square-bracket] parts before sending. The AI left them blank so it wouldn’t guess.</div>}
                <label className="field">
                  <span className="field-label">Reply drafted by {who(sel.handledBy)?.name} (you can edit it)</span>
                  <textarea className="textarea" rows={9} value={text} onChange={(e) => setText(e.target.value)} />
                </label>
                {risky && (
                  <label className="inline small" style={{ gap: 10 }}>
                    <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />
                    I checked this reply and it doesn’t promise anything I haven’t agreed to.
                  </label>
                )}
                {sendError && <div role="alert" className="small" style={{ color: 'var(--danger-ink)', background: 'var(--danger-soft)', border: '1px solid #F2C9C4', borderRadius: 10, padding: '10px 12px' }}>{sendError}</div>}
                <div className="inline" style={{ gap: 10 }}>
                  <button type="button" className="btn btn-primary" disabled={!text.trim() || sending || (risky && !checked) || /\[[^\]]+\]/.test(text)} onClick={send}>
                    {sending ? 'Sending…' : text === sel.draft ? 'Approve & send' : 'Send my edited version'}
                  </button>
                  {text !== sel.draft && <button type="button" className="btn" onClick={() => setText(sel.draft)}>Undo my edits</button>}
                  <button type="button" className="btn btn-text-danger" onClick={() => actions.discardEmailDraft(sel.id)}>Discard draft, I’ll handle it</button>
                </div>
              </div>
            )}

            {sel.status === 'replied' && sel.reply && (
              <div className="stack" style={{ '--gap': '6px' }}>
                <span className="label-caps">Reply sent</span>
                <div style={{ borderLeft: '3px solid var(--accent)', padding: '4px 0 4px 14px', lineHeight: 1.6, whiteSpace: 'pre-line' }} className="ink2">{sel.reply}</div>
              </div>
            )}
          </article>
        </div>
      )}
    </section>
  );
}

function ConnectDialog({ team, onClose, onDone }) {
  const [step, setStep] = useState('pick'); // pick → setup → (signin | server)
  const [provider, setProvider] = useState(null);
  const [members, setMembers] = useState(team.filter((t) => t.roleId === 'receptionist').map((t) => t.id));
  const [perms, setPerms] = useState({ read: true, draft: true, send: true, organize: true });
  const [sendMode, setSendMode] = useState('ask');
  const [address, setAddress] = useState('');
  const [preset, setPreset] = useState('custom');
  const [server, setServer] = useState({ password: '', imapHost: '', imapPort: 993, smtpHost: '', smtpPort: 465 });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState('oneClick');
  const ref = useRef(null);
  const p = provider && providerById[provider];
  const methods = METHODS[provider] || [];
  const pickProvider = (id) => {
    setProvider(id);
    const ms = METHODS[id];
    setMethod(ms ? (ms.find((m) => m.ready) || ms[0]).id : 'server');
    if (id === 'imap') pickPreset('custom');
    setStep('setup');
  };

  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.querySelector('input, select, button:not([aria-label="Close"])')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const settings = { members, perms, sendMode: perms.send ? sendMode : 'ask', dailyLimit: 50, signature: '', since: today };
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.trim());

  const next = () => {
    setError('');
    if (method === 'oneClick') {
      const url = api.emailConnectUrl(provider, settings);
      if (url) { window.location.href = url; return; }
      setStep('signin');
    } else if (method === 'ownApp') setStep('msapp');
    else {
      if (method === 'appPassword') pickPreset('gmail');
      setStep('server');
    }
  };

  const connectMsApp = async (keys) => {
    setError('');
    if (!validEmail) return setError('Enter the mailbox address first.');
    setBusy(true);
    try {
      const res = await api.addMicrosoftAppMailbox({ provider: 'microsoft', method: 'ownApp', address: address.trim(), ...keys, ...settings });
      onDone({ ...(res && res.id ? res : {}), provider: 'microsoft', method: 'ownApp', address: address.trim(), ...settings });
    } catch {
      setError('Microsoft didn’t accept those keys. Check admin consent was granted for Mail.ReadWrite and Mail.Send.');
    }
    setBusy(false);
  };

  const pickPreset = (id) => {
    setPreset(id);
    const pr = IMAP_PRESETS.find((x) => x.id === id);
    setServer({ ...server, imapHost: pr.imapHost, imapPort: pr.imapPort, smtpHost: pr.smtpHost, smtpPort: pr.smtpPort });
  };

  const connectServer = async (e) => {
    e.preventDefault();
    setError('');
    if (!validEmail) return setError('Enter the full email address.');
    if (!server.password || !server.imapHost || !server.smtpHost) return setError('Fill in the password and both server addresses.');
    setBusy(true);
    try {
      const prov = method === 'appPassword' ? 'google' : 'imap';
      const res = await api.addImapMailbox({ provider: 'imap', method: method === 'appPassword' ? 'appPassword' : 'server', address: address.trim(), ...server, ...settings });
      onDone(res && res.id ? res : { provider: prov, method: method === 'appPassword' ? 'appPassword' : 'server', address: address.trim(), ...settings });
    } catch (err) {
      setError(err.message && !/failed: \d+$/.test(err.message) ? err.message : 'Couldn’t sign in to that mailbox. Check the password and server settings.');
    }
    setBusy(false);
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="ec-h" className="modal stack" style={{ '--gap': '18px', maxWidth: 560 }}>
        <div className="inline between" style={{ flexWrap: 'nowrap' }}>
          <div className="inline" style={{ gap: 12, flexWrap: 'nowrap' }}>
            {p && <Mark p={p} size={40} />}
            <h2 id="ec-h" style={{ font: '600 22px var(--display)' }}>{p ? `Connect ${p.name}` : 'Connect a mailbox'}</h2>
          </div>
          <button type="button" className="btn btn-sm btn-ghost" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>

        {step === 'pick' && (
          <div className="stack" style={{ '--gap': '10px' }}>
            <span className="small muted">Where is your business email?</span>
            {EMAIL_PROVIDERS.map((ep) => (
              <button key={ep.id} type="button" className="card inline" style={{ padding: 14, gap: 14, flexWrap: 'nowrap', textAlign: 'left', cursor: 'pointer' }}
                onClick={() => pickProvider(ep.id)}>
                <Mark p={ep} size={40} />
                <span className="stack grow" style={{ '--gap': '2px' }}><span className="h3">{ep.name}</span><span className="tiny muted" style={{ lineHeight: 1.45 }}>{ep.needs}</span></span>
                <Icon name="next" />
              </button>
            ))}
          </div>
        )}

        {step === 'setup' && (
          <>
            <div className="row" style={{ gap: 24 }}>
              <div className="stack" style={{ flex: '1 1 200px', '--gap': '2px' }}>
                <span className="label-caps">Who can use it</span>
                {team.map((t) => <Check key={t.id} checked={members.includes(t.id)} onChange={(v) => setMembers(v ? [...members, t.id] : members.filter((x) => x !== t.id))}>{t.name} · <span className="muted">{t.role}</span></Check>)}
              </div>
              <div className="stack" style={{ flex: '1 1 200px', '--gap': '2px' }}>
                <span className="label-caps">What they can do</span>
                {Object.entries(EMAIL_ABILITIES).map(([k, label]) => <Check key={k} checked={perms[k]} onChange={(v) => setPerms({ ...perms, [k]: v })}>{label}</Check>)}
              </div>
            </div>
            {perms.send && (
              <div className="stack" style={{ '--gap': '6px' }}>
                <span className="label-caps">When they send</span>
                <div role="group" aria-label="Sending rule" className="seg" style={{ alignSelf: 'flex-start' }}>
                  {SEND_MODES.map((s) => <button key={s.id} type="button" aria-pressed={sendMode === s.id} onClick={() => setSendMode(s.id)}>{s.label}</button>)}
                </div>
                <span className="tiny muted">{modeById[sendMode].desc} You can change this any time.</span>
              </div>
            )}
            {methods.length > 0 && (
              <div className="stack" style={{ '--gap': '8px' }}>
                <span className="label-caps">How to connect</span>
                {methods.map((m) => (
                  <label key={m.id} className="card inline" style={{ padding: 14, gap: 12, flexWrap: 'nowrap', alignItems: 'flex-start', cursor: m.ready ? 'pointer' : 'not-allowed', opacity: m.ready ? 1 : 0.55, borderColor: method === m.id ? 'var(--accent)' : undefined, background: method === m.id ? 'var(--accent-soft)' : undefined }}>
                    <input type="radio" name="em-method" checked={method === m.id} disabled={!m.ready} onChange={() => setMethod(m.id)} style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--accent)' }} />
                    <span className="stack" style={{ '--gap': '2px' }}>
                      <span className="inline" style={{ gap: 8 }}><strong>{m.title}</strong>{!m.ready && <span className="pill tone-gray">Coming soon</span>}</span>
                      <span className="small muted" style={{ lineHeight: 1.45 }}>{m.ready ? m.desc : m.wait}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
            {method === 'oneClick' && <p className="tiny muted" style={{ lineHeight: 1.5 }}>You’ll sign in on {provider === 'google' ? 'Google' : 'Microsoft'}’s own page and approve access there. We never see your email password, and you can disconnect at any time.</p>}
            <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn" onClick={() => setStep('pick')}>Back</button>
              <button type="button" className="btn btn-primary" disabled={!members.length || !perms.read} onClick={next}>
                {method === 'oneClick' ? `Continue to ${provider === 'google' ? 'Google' : 'Microsoft'}` : method === 'ownApp' ? 'Next: add keys' : method === 'appPassword' ? 'Next: add app password' : 'Next: server settings'}<Icon name="arrow" size={16} />
              </button>
            </div>
            {(!members.length || !perms.read) && <span className="tiny muted" style={{ textAlign: 'right' }}>Pick at least one person and allow “Read emails”.</span>}
          </>
        )}

        {step === 'signin' && (
          <form className="stack" style={{ '--gap': '14px' }} onSubmit={(e) => { e.preventDefault(); if (validEmail) onDone({ provider, method: 'oneClick', address: address.trim(), ...settings }); }}>
            <div className="soft-box small ink2" style={{ lineHeight: 1.5 }}>
              <strong>Sample mode.</strong> With a backend connected, this is where {provider === 'google' ? 'Google' : 'Microsoft'}’s sign-in window opens. For now, type the address to pretend it worked.
            </div>
            <div className="field"><label htmlFor="ec-addr">Email address</label><input id="ec-addr" type="email" className="input" placeholder="hello@yourbusiness.com" value={address} onChange={(e) => setAddress(e.target.value)} /></div>
            <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn" onClick={() => setStep('setup')}>Back</button>
              <button type="submit" className="btn btn-primary" disabled={!validEmail}>Finish connecting</button>
            </div>
          </form>
        )}

        {step === 'msapp' && (
          <KeysForm guide={MICROSOFT_APP} platformName="Microsoft Entra" busy={busy} error={error}
            onBack={() => setStep('setup')} onSubmit={connectMsApp}
            before={<div className="field"><label htmlFor="ec-a3">Mailbox address</label><input id="ec-a3" type="email" className="input" placeholder="hello@yourbusiness.com" value={address} onChange={(e) => setAddress(e.target.value)} /></div>} />
        )}

        {step === 'server' && (
          <form noValidate className="stack" style={{ '--gap': '14px' }} onSubmit={connectServer}>
            {method === 'appPassword' && (
              <div className="soft-box stack" style={{ '--gap': '8px', padding: 16 }}>
                <span className="label-caps">How to get an app password</span>
                <ol className="stack small ink2" style={{ margin: 0, paddingLeft: 20, '--gap': '6px', lineHeight: 1.5 }}>
                  {GMAIL_APP_PASSWORD_STEPS.map((st, i) => <li key={i}>{st}</li>)}
                </ol>
                <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="small" style={{ fontWeight: 600, alignSelf: 'flex-start' }}>Open Google app passwords ↗</a>
              </div>
            )}
            {method !== 'appPassword' && <label className="field"><span className="field-label">Email provider</span>
              <select className="select" value={preset} onChange={(e) => pickPreset(e.target.value)}>
                {IMAP_PRESETS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>}
            <div className="field"><label htmlFor="ec-a2">Email address</label><input id="ec-a2" type="email" className="input" autoComplete="off" value={address} onChange={(e) => setAddress(e.target.value)} /></div>
            <div className="field">
              <label htmlFor="ec-pw">{method === 'appPassword' ? 'App password (16 letters)' : 'Password'}</label>
              <input id="ec-pw" type="password" className="input" autoComplete="new-password" value={server.password} onChange={(e) => setServer({ ...server, password: e.target.value })} />
              {method !== 'appPassword' && IMAP_PRESETS.find((x) => x.id === preset)?.appPw && <span className="tiny muted">This provider needs an <strong>app password</strong>, not your normal one. Create it in your email account’s security settings.</span>}
            </div>
            <div className="row" style={{ gap: 12 }}>
              <div className="field" style={{ flex: '3 1 200px' }}><label htmlFor="ec-ih">Incoming (IMAP) server</label><input id="ec-ih" className="input" placeholder="imap.example.com" value={server.imapHost} onChange={(e) => setServer({ ...server, imapHost: e.target.value })} /></div>
              <div className="field" style={{ flex: '1 1 80px' }}><label htmlFor="ec-ip">Port</label><input id="ec-ip" type="number" className="input" value={server.imapPort} onChange={(e) => setServer({ ...server, imapPort: Number(e.target.value) })} /></div>
            </div>
            <div className="row" style={{ gap: 12 }}>
              <div className="field" style={{ flex: '3 1 200px' }}><label htmlFor="ec-sh">Outgoing (SMTP) server</label><input id="ec-sh" className="input" placeholder="smtp.example.com" value={server.smtpHost} onChange={(e) => setServer({ ...server, smtpHost: e.target.value })} /></div>
              <div className="field" style={{ flex: '1 1 80px' }}><label htmlFor="ec-sp">Port</label><input id="ec-sp" type="number" className="input" value={server.smtpPort} onChange={(e) => setServer({ ...server, smtpPort: Number(e.target.value) })} /></div>
            </div>
            <p className="tiny muted" style={{ lineHeight: 1.5 }}>Your password is sent straight to our server, which checks it and stores it encrypted. It is never saved in your browser.</p>
            {error && <div role="alert" className="small" style={{ color: 'var(--danger-ink)', background: 'var(--danger-soft)', border: '1px solid #F2C9C4', borderRadius: 10, padding: '10px 12px' }}>{error}</div>}
            <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn" onClick={() => setStep('setup')}>Back</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Testing connection…' : 'Connect mailbox'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
