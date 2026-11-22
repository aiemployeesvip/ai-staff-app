// Zoe's unified chat inbox: every app you're signed into, with its latest messages underneath.
// You can forward new messages from an app to your phone by text, and ignore messages from certain people.
// Reads live from the chat tabs in the posting browser (WhatsApp, Telegram, ...). Apps without a reader
// yet show as signed in with no preview.
import { useEffect, useState } from 'react';
import { PageHeader, Icon } from '../components/ui.jsx';
import { getChatInbox, saveMessageSettings } from '../api/client.js';
import LockedNumbers from '../components/LockedNumbers.jsx';


export default function MessagesInbox() {
  const [data, setData] = useState(null);     // { apps, settings } or { error }
  const [settings, setSettings] = useState({ forwardPhone: '', apps: {}, ignore: [] });
  const [ignoreWho, setIgnoreWho] = useState('');
  const [ignoreSite, setIgnoreSite] = useState('');
  const [saved, setSaved] = useState(false);

  const load = () => getChatInbox().then((d) => { setData(d); if (d.settings) setSettings(d.settings); }).catch((e) => setData({ error: e.message }));
  useEffect(() => { load(); const t = setInterval(load, 30_000); return () => clearInterval(t); }, []);

  const persist = async (next) => {
    setSettings(next); setSaved(false);
    try { await saveMessageSettings(next); setSaved(true); setTimeout(() => setSaved(false), 1500); } catch { /* keep the UI state */ }
  };
  const toggleForward = (appId) => persist({ ...settings, apps: { ...settings.apps, [appId]: { ...(settings.apps[appId] || {}), forward: !settings.apps[appId]?.forward } } });
  const setPhone = (v) => setSettings({ ...settings, forwardPhone: v });
  // Ignore entries are { who, site? }. Old data may have plain strings -> treat as { who }.
  const ignoreList = (settings.ignore || []).map((e) => (typeof e === 'string' ? { who: e } : e));
  const addIgnore = () => {
    const who = ignoreWho.trim(); const site = ignoreSite.trim();
    if (!who || ignoreList.some((e) => e.who === who && (e.site || '') === site)) return;
    setIgnoreWho(''); setIgnoreSite('');
    persist({ ...settings, ignore: [...ignoreList, site ? { who, site } : { who }] });
  };
  const removeIgnore = (i) => persist({ ...settings, ignore: ignoreList.filter((_, idx) => idx !== i) });

  const apps = data?.apps || [];
  const forwardingOn = Object.values(settings.apps || {}).some((a) => a?.forward);

  return (
    <>
      <PageHeader title="Messages" sub="Every chat inbox you're signed into, in one place. Zoe can text new messages to your phone and skip anyone you ignore.">
        <button type="button" className="btn btn-sm" onClick={load}>Refresh</button>
      </PageHeader>

      {data?.error && <div className="small" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--warn-soft)', color: 'var(--warn-ink)' }}>Couldn't reach the inbox: {data.error}</div>}
      {data?.ok === false && <div className="small" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--warn-soft)', color: 'var(--warn-ink)' }}>The posting browser isn't open, so there's nothing to read yet. Open it and sign into your chat apps.</div>}

      {/* Forward-to-phone + ignore list */}
      <section className="card card-pad stack" style={{ '--gap': '14px' }}>
        <div className="stack" style={{ '--gap': '4px' }}>
          <strong className="small">Forward new messages to my phone</strong>
          <span className="tiny muted" style={{ lineHeight: 1.45 }}>When on for an app, Zoe texts you each new message from it (except people on your ignore list). Turn it on per app below.</span>
        </div>
        <label className="inline" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span className="tiny" style={{ fontWeight: 600 }}>Text them to:</span>
          <input className="input" type="tel" value={settings.forwardPhone} onChange={(e) => setPhone(e.target.value)} onBlur={() => persist(settings)}
            placeholder="Your phone number" style={{ maxWidth: 220, minHeight: 38 }} />
          {forwardingOn && !settings.forwardPhone && <span className="tiny" style={{ color: 'var(--warn-ink)' }}>Add your number so forwarding can send.</span>}
          {saved && <span className="tiny" style={{ color: 'var(--accent-ink)' }}>Saved ✓</span>}
        </label>
        <div className="stack" style={{ '--gap': '6px' }}>
          <span className="tiny" style={{ fontWeight: 600 }}>Ignore list (messages from these people are never forwarded)</span>
          <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
            {ignoreList.map((e, i) => (
              <span key={`${e.who}|${e.site || ''}`} className="inline" style={{ gap: 6, padding: '4px 8px 4px 12px', borderRadius: 999, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                <span className="tiny" style={{ fontWeight: 600 }}>{e.who}{e.site ? <span className="muted" style={{ fontWeight: 500 }}> · on {e.site}</span> : null}</span>
                <button type="button" className="btn btn-xs btn-ghost" aria-label={`Remove ${e.who}`} onClick={() => removeIgnore(i)} style={{ padding: 2 }}><Icon name="close" size={13} /></button>
              </span>
            ))}
          </div>
          <div className="inline" style={{ gap: 6, flexWrap: 'wrap' }}>
            <input className="input" value={ignoreWho} onChange={(e) => setIgnoreWho(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addIgnore()}
              placeholder="Name, number, or username" style={{ flex: '1 1 180px', maxWidth: 220, minHeight: 36 }} />
            <input className="input" value={ignoreSite} onChange={(e) => setIgnoreSite(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addIgnore()}
              placeholder="From which app/URL (optional)" style={{ flex: '1 1 180px', maxWidth: 220, minHeight: 36 }} />
            <button type="button" className="btn btn-sm" onClick={addIgnore}>Add</button>
          </div>
          <span className="tiny muted" style={{ lineHeight: 1.4 }}>Leave the app/URL blank to ignore that person everywhere, or set it (e.g. “whatsapp” or “web.whatsapp.com”) to ignore them only there.</span>
        </div>
      </section>

      <LockedNumbers />

      {/* One header per app, latest messages under it */}
      {!data ? <div className="empty small muted">Loading your inboxes…</div> : apps.map((app) => {
        const fwd = !!settings.apps[app.id]?.forward;
        return (
          <section key={app.id} className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head inline between" style={{ gap: 12, flexWrap: 'nowrap' }}>
              <span className="inline" style={{ gap: 10, minWidth: 0 }}>
                <span className="dot" style={{ width: 9, height: 9, borderRadius: 999, flex: 'none', background: app.signedIn ? 'var(--accent)' : 'var(--muted)' }} />
                <h2 className="h2" style={{ fontSize: 15 }}>{app.name}</h2>
                {app.open && !app.signedIn && <span className="pill tone-gray">Not signed in</span>}
                {!app.open && <span className="pill tone-gray">Not open</span>}
                {app.signedIn && !app.hasReader && <span className="pill tone-gray">No preview yet</span>}
              </span>
              {(app.signedIn || !app.open) && (
                <label className="inline" style={{ gap: 6, flex: 'none', cursor: 'pointer' }} title="Text new messages from this app to your phone">
                  <input type="checkbox" checked={fwd} onChange={() => toggleForward(app.id)} style={{ width: 15, height: 15, accentColor: 'var(--accent)' }} />
                  <span className="tiny" style={{ fontWeight: 600, color: fwd ? 'var(--accent-ink)' : 'var(--muted)' }}>Forward via text</span>
                </label>
              )}
            </div>
            {app.conversations?.length ? (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {app.conversations.map((c, i) => (
                  <li key={i} className="inline between" style={{ gap: 12, padding: '10px 24px', borderTop: '1px solid var(--border-soft)', flexWrap: 'nowrap' }}>
                    <span className="stack" style={{ '--gap': '2px', minWidth: 0 }}>
                      <strong className="small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.from}</strong>
                      <span className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.fromYou ? 'You: ' : ''}{c.text || '—'}</span>
                    </span>
                    {c.time && <span className="tiny muted" style={{ flex: 'none' }}>{c.time}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="small muted" style={{ padding: '12px 24px' }}>
                {!app.open ? 'Tick "Forward via text" and Zoe opens this inbox in a minimized window and watches it.'
                  : !app.signedIn ? 'Sign in below to see messages here.'
                  : !app.hasReader ? 'Signed in. Reading messages from this app is coming next.'
                  : 'No recent conversations.'}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
