// Messages: one section per chat app with its latest conversations right under the name.
// [Reply] opens a chat window under that conversation to read it and answer (the app types it into
// the site in a minimized window). Apps that aren't connected show a box to paste their messenger URL.
import { useEffect, useRef, useState } from 'react';
import { getAllChats, getChatThread, sendChatMessage, saveMessageSettings } from '../api/client.js';
import { Icon } from '../components/ui.jsx';
import LockedNumbers from '../components/LockedNumbers.jsx';
import TextCommands from '../components/TextCommands.jsx';

const ORDER = ['igdm', 'messenger', 'xdm', 'tiktokdm', 'linkedindm', 'whatsapp', 'telegram', 'discord', 'slack', 'teams', 'googlechat'];
const CHECK_OPTIONS = [['always', 'All the time'], ['15', 'Every 15 minutes'], ['30', 'Every 30 minutes'], ['60', 'Every hour'], ['240', 'Every 4 hours'], ['480', 'Every 8 hours'], ['720', 'Every 12 hours'], ['1440', 'Every 24 hours']];
const NAMES = { igdm: 'Instagram', messenger: 'Facebook Messenger', xdm: 'X', tiktokdm: 'TikTok', linkedindm: 'LinkedIn', whatsapp: 'WhatsApp', telegram: 'Telegram', discord: 'Discord', slack: 'Slack', teams: 'Microsoft Teams', googlechat: 'Google Chat' };

// The chat window that opens under a conversation.
function ChatWindow({ app, from, onClose }) {
  const [thread, setThread] = useState({ loading: true });
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const endRef = useRef(null);
  const sendingRef = useRef(false);
  sendingRef.current = sending;

  useEffect(() => {
    let live = true;
    const load = () => getChatThread(app, from)
      .then((r) => { if (live && !sendingRef.current) setThread(r.ok ? { messages: r.messages, to: r.to } : { error: r.reason }); })
      .catch((e) => live && setThread((t) => (t.messages ? t : { error: e.message })));
    load();
    const t = setInterval(load, 20_000);   // stays fresh while open (its window is kept open, so this is quick)
    return () => { live = false; clearInterval(t); };
  }, [app, from]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }); }, [thread]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true); setErr('');
    try {
      const r = await sendChatMessage(app, from, text);
      if (r.ok) { setDraft(''); setThread({ messages: r.messages, to: r.to }); }
      else setErr(`Didn't send: ${r.reason}.`);
    } catch (e) { setErr(`Didn't send: ${e.message}`); }
    setSending(false);
  };

  return (
    <div style={{ margin: '0 20px 12px', border: '1px solid var(--border-soft)', borderRadius: 12, overflow: 'hidden', background: 'var(--surface, #fff)' }}>
      <div style={{ maxHeight: 320, overflowY: 'auto', padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {thread.loading && <div className="small muted">Opening the conversation… (about 10 seconds the first time)</div>}
        {thread.error && <div className="small" style={{ color: 'var(--danger-ink)' }}>Couldn't open it: {thread.error}</div>}
        {thread.messages && !thread.messages.length && <div className="small muted">No messages to show.</div>}
        {thread.messages?.map((m, i) => (
          <div key={i} style={{ alignSelf: m.you ? 'flex-end' : 'flex-start', maxWidth: '80%', padding: '6px 11px', borderRadius: 14, whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 14, lineHeight: 1.4,
            background: m.you ? 'var(--accent)' : 'var(--surface-2, #f1f2f4)', color: m.you ? '#fff' : 'inherit' }}>
            {m.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <div style={{ borderTop: '1px solid var(--border-soft)', padding: 10, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <textarea className="input" rows={2} autoFocus value={draft} disabled={sending || !!thread.error}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } if (e.key === 'Escape') onClose(); }}
          placeholder={`Write back to ${thread.to || from}…`} style={{ flex: 1, resize: 'vertical', minHeight: 42 }} />
        <button type="button" className="btn btn-primary btn-sm" onClick={send} disabled={sending || !draft.trim() || !!thread.error}>{sending ? 'Sending…' : 'Send'}</button>
        <button type="button" className="btn btn-sm" onClick={onClose}>Close</button>
      </div>
      {err && <div className="tiny" style={{ padding: '0 12px 10px', color: 'var(--danger-ink)' }}>{err}</div>}
    </div>
  );
}

// "To connect WhatsApp, paste your WhatsApp messenger URL" + Connect.
function ConnectBox({ app, urls, onSaved }) {
  const [v, setV] = useState(urls[app.id] || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const name = NAMES[app.id] || app.name;
  const save = async () => {
    let u = v.trim();
    if (!u) { setMsg(`Paste your ${name} messenger link first.`); return; }
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try { new URL(u); } catch { setMsg("That link doesn't look right."); return; }
    setBusy(true); setMsg('');
    try { await saveMessageSettings({ messageUrls: { ...urls, [app.id]: u } }); setV(u); setMsg('Saved. Opening it…'); onSaved(); }
    catch (e) { setMsg(e.message); }
    setBusy(false);
  };
  const saved = !!urls[app.id];
  return (
    <div className="stack" style={{ '--gap': '6px', padding: '9px 20px', borderTop: '1px solid var(--border-soft)' }}>
      <span className="small">
        {saved && app.open && !app.signedIn
          ? <>Opened your {name} link, but you're not signed in yet. Sign in to {name} in the posting browser{app.id === 'whatsapp' || app.id === 'telegram' ? ' (scan the QR code with your phone)' : ''}, then refresh.</>
          : <>To connect {name}, paste your {name} messenger URL.</>}
      </span>
      <div className="inline" style={{ gap: 8, flexWrap: 'nowrap' }}>
        <input className="input" type="url" value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()}
          placeholder={app.defaultUrl || 'https://…'} style={{ flex: 1, minHeight: 38 }} />
        <button type="button" className="btn btn-sm btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : saved ? 'Update' : 'Connect'}</button>
      </div>
      {msg && <span className="tiny muted">{msg}</span>}
    </div>
  );
}

// Forward-to-phone, ignore list and locked numbers (tucked into a fold so the messages stay up top).
function ForwardSettings({ settings, save }) {
  const [phone, setPhone] = useState(settings.forwardPhone || '');
  const [who, setWho] = useState('');
  const [site, setSite] = useState('');
  useEffect(() => { setPhone(settings.forwardPhone || ''); }, [settings.forwardPhone]);
  const ignoreList = (settings.ignore || []).map((e) => (typeof e === 'string' ? { who: e } : e));
  const addIgnore = () => {
    const w = who.trim(), st = site.trim();
    if (!w || ignoreList.some((e) => e.who === w && (e.site || '') === st)) return;
    setWho(''); setSite('');
    save({ ignore: [...ignoreList, st ? { who: w, site: st } : { who: w }] });
  };
  return (
    <details className="card" style={{ overflow: 'hidden' }}>
      <summary className="small" style={{ cursor: 'pointer', padding: '10px 20px', fontWeight: 600 }}>
        Text new messages to my phone{settings.forwardPhone ? ` (${settings.forwardPhone})` : ''} · ignore list · locked numbers · what you can text
      </summary>
      <div className="stack" style={{ '--gap': '14px', padding: '4px 20px 16px' }}>
        <label className="inline" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span className="tiny" style={{ fontWeight: 600 }}>Text new messages to:</span>
          <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} onBlur={() => phone !== settings.forwardPhone && save({ forwardPhone: phone })}
            placeholder="Your phone number" style={{ maxWidth: 220, minHeight: 36 }} />
          <span className="tiny muted">Tick "Text me" on each app below to turn it on.</span>
        </label>
        <div className="stack" style={{ '--gap': '6px' }}>
          <span className="tiny" style={{ fontWeight: 600 }}>Ignore list (never texted to you)</span>
          {ignoreList.length > 0 && (
            <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
              {ignoreList.map((e, i) => (
                <span key={`${e.who}|${e.site || ''}`} className="inline" style={{ gap: 6, padding: '3px 8px 3px 12px', borderRadius: 999, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                  <span className="tiny" style={{ fontWeight: 600 }}>{e.who}{e.site ? <span className="muted" style={{ fontWeight: 500 }}> · on {e.site}</span> : null}</span>
                  <button type="button" className="btn btn-xs btn-ghost" aria-label={`Remove ${e.who}`} onClick={() => save({ ignore: ignoreList.filter((_, idx) => idx !== i) })} style={{ padding: 2 }}><Icon name="close" size={13} /></button>
                </span>
              ))}
            </div>
          )}
          <div className="inline" style={{ gap: 6, flexWrap: 'wrap' }}>
            <input className="input" value={who} onChange={(e) => setWho(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addIgnore()} placeholder="Name, number, or username" style={{ flex: '1 1 180px', maxWidth: 220, minHeight: 34 }} />
            <input className="input" value={site} onChange={(e) => setSite(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addIgnore()} placeholder="Only on this app (optional)" style={{ flex: '1 1 180px', maxWidth: 220, minHeight: 34 }} />
            <button type="button" className="btn btn-sm" onClick={addIgnore}>Add</button>
          </div>
        </div>
        <LockedNumbers />
        <TextCommands compact />
      </div>
    </details>
  );
}

// The last inbox we showed, kept while you're on other tabs: coming back shows it instantly, then it
// quietly refreshes in the background.
let lastInbox = null;

export default function ChatCenter() {
  const [data, setDataRaw] = useState(lastInbox);   // { apps, chatApps, urls, settings } or { error }
  const [refreshing, setRefreshing] = useState(false);
  const setData = (v) => setDataRaw((prev) => { const next = typeof v === 'function' ? v(prev) : v; if (next && !next.error) lastInbox = next; return next; });
  const [open, setOpen] = useState(null);   // 'app|from' of the conversation with its chat window open

  const load = () => { setRefreshing(true); return getAllChats().then((d) => {
    if (d?.ok === false) { setData({ error: "The posting browser isn't open, so there's nothing to read yet. Open it and refresh." }); return; }
    setData({ apps: d.apps || [], chatApps: d.chatApps || [], urls: d.settings?.messageUrls || {}, settings: d.settings || { apps: {} } });
  }).catch((e) => setData((prev) => (prev && !prev.error ? prev : { error: e.message }))).finally(() => setRefreshing(false)); };

  // Re-check on its own only when set to "All the time"; otherwise once on open (and the Refresh button),
  // so the pages can close.
  const always = (data?.settings?.checkEvery || 'always') === 'always';
  useEffect(() => { load(); }, []);
  useEffect(() => { if (!always) return undefined; const t = setInterval(load, 45_000); return () => clearInterval(t); }, [always]);

  // Save just the changed setting (so it never overwrites something else saved meanwhile).
  const save = async (patch) => {
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
    try { await saveMessageSettings(patch); } catch { /* keep the UI state */ }
  };

  if (!data) return <div className="empty small muted">Checking your inboxes… (the first look can take about 15 seconds)</div>;
  if (data.error) return <div className="small" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--warn-soft)', color: 'var(--warn-ink)' }}>{data.error}</div>;

  const byId = Object.fromEntries(data.apps.map((a) => [a.id, a]));
  const apps = ORDER.filter((id) => byId[id]).map((id) => byId[id]);
  const fwd = data.settings.apps || {};
  const toggleForward = (id) => save({ apps: { ...fwd, [id]: { ...(fwd[id] || {}), forward: !fwd[id]?.forward } } });

  return (
    <>
      <div className="inline between" style={{ gap: 8, flexWrap: 'wrap' }}>
        <label className="inline" style={{ gap: 8 }}>
          <span className="small" style={{ fontWeight: 600 }}>Check for new messages:</span>
          <select className="input" value={data.settings.checkEvery || 'always'} onChange={(e) => save({ checkEvery: e.target.value })} style={{ minHeight: 34, width: 'auto' }}>
            {CHECK_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <span className="tiny muted">{(data.settings.checkEvery || 'always') === 'always' ? 'Pages stay open (uses more memory).' : 'Pages open just to check, then close.'}</span>
        </label>
        <button type="button" className="btn btn-sm" onClick={load} disabled={refreshing}>{refreshing ? 'Checking…' : 'Refresh'}</button>
      </div>
      <ForwardSettings settings={data.settings} save={save} />
      {apps.map((app) => {
        const canReply = data.chatApps.includes(app.id);
        const name = NAMES[app.id] || app.name;
        const on = !!fwd[app.id]?.forward;
        return (
          <section key={app.id} className="card" style={{ overflow: 'hidden' }}>
            <div className="inline between" style={{ gap: 10, padding: '9px 20px', flexWrap: 'nowrap' }}>
              <span className="inline" style={{ gap: 8 }}>
                <span style={{ width: 8, height: 8, borderRadius: 999, flex: 'none', background: app.signedIn ? 'var(--accent)' : 'var(--muted)' }} />
                <strong style={{ fontSize: 15 }}>{name}</strong>
              </span>
              {app.signedIn && app.hasReader && (
                <label className="inline" style={{ gap: 6, cursor: 'pointer' }} title="Text new messages from this app to your phone">
                  <input type="checkbox" checked={on} onChange={() => toggleForward(app.id)} style={{ width: 14, height: 14, accentColor: 'var(--accent)' }} />
                  <span className="tiny" style={{ fontWeight: 600, color: on ? 'var(--accent-ink)' : 'var(--muted)' }}>Text me</span>
                </label>
              )}
            </div>
            {!app.signedIn ? (
              <ConnectBox app={app} urls={data.urls} onSaved={() => setTimeout(load, 4000)} />
            ) : !app.hasReader ? (
              <div className="small muted" style={{ padding: '9px 20px', borderTop: '1px solid var(--border-soft)' }}>Connected. Showing {name} messages here is coming next.</div>
            ) : !app.conversations?.length ? (
              <div className="small muted" style={{ padding: '9px 20px', borderTop: '1px solid var(--border-soft)' }}>No recent conversations.</div>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {app.conversations.map((c, i) => {
                  const key = `${app.id}|${c.from}`;
                  const isOpen = open === key;
                  return (
                    <li key={key + i} style={{ borderTop: '1px solid var(--border-soft)' }}>
                      <div className="inline between" style={{ gap: 12, padding: '7px 20px', flexWrap: 'nowrap' }}>
                        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} className="small">
                          <strong>{c.from}</strong>
                          <span className="muted">{c.text ? ` : ${c.fromYou ? 'You: ' : ''}${c.text}` : ''}</span>
                        </span>
                        <span className="inline" style={{ gap: 10, flex: 'none' }}>
                          {c.time && <span className="tiny muted">{c.time}</span>}
                          {canReply && (
                            <button type="button" className={`btn btn-sm${isOpen ? '' : ' btn-primary'}`} onClick={() => setOpen(isOpen ? null : key)}>
                              {isOpen ? 'Close' : 'Reply'}
                            </button>
                          )}
                        </span>
                      </div>
                      {isOpen && <ChatWindow app={app.id} from={c.from} onClose={() => setOpen(null)} />}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}
