// Chat sign-ins: sign into each chat app, and set the exact URL that opens its MESSAGES/inbox page
// (e.g. Instagram's /direct/inbox). Zoe opens that so it lands straight on the conversations. If a chat
// site isn't listed, add it by name + its inbox URL and sign in to it like the rest.
import { useEffect, useState } from 'react';
import { PageHeader } from '../components/ui.jsx';
import SiteTabs from '../components/SiteTabs.jsx';
import SITES from '../data/sites.js';
import { getChatInbox, saveMessageSettings } from '../api/client.js';

const nameOf = Object.fromEntries(SITES.map((s) => [s.id, s.name]));
const slug = (s) => 'chat-' + String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) + '-' + Math.random().toString(36).slice(2, 6);

export default function ChatSignins({ sites = [], urlsOnly = false, names = {}, placeholders = {}, title }) {
  const desktop = typeof window !== 'undefined' ? window.desktop : null;
  const [urls, setUrls] = useState({});
  const [custom, setCustom] = useState([]);   // chat sites the user added
  const [others, setOthers] = useState([]);   // the site-kind custom sites, preserved on save
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => { getChatInbox().then((d) => {
    setUrls(d.settings?.messageUrls || {});
    const all = d.settings?.customSites || [];
    setCustom(all.filter((s) => s.kind === 'chat'));
    setOthers(all.filter((s) => s.kind !== 'chat'));
  }).catch(() => {}); }, []);

  const flash = () => { setSaved(true); setTimeout(() => setSaved(false), 1500); };
  const saveUrls = async (next) => { setUrls(next); try { await saveMessageSettings({ messageUrls: next }); flash(); } catch { /* keep UI */ } };
  const setUrlFor = (id, v) => setUrls({ ...urls, [id]: v });
  const commit = (id) => { const v = (urls[id] || '').trim(); if (desktop?.setSiteUrl && v) desktop.setSiteUrl(id, v).catch(() => {}); saveUrls({ ...urls, [id]: v }); };

  const add = async () => {
    setErr('');
    const n = name.trim(); let u = url.trim();
    if (!n || !u) { setErr('Add a name and the inbox web address.'); return; }
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try { new URL(u); } catch { setErr("That web address doesn't look right."); return; }
    const site = { id: slug(n), name: n, url: u, kind: 'chat' };
    const nextCustom = [...custom, site];
    const nextUrls = { ...urls, [site.id]: u };
    setCustom(nextCustom); setUrls(nextUrls); setName(''); setUrl('');
    try { await saveMessageSettings({ customSites: [...others, ...nextCustom], messageUrls: nextUrls }); flash(); } catch { /* */ }
  };
  const remove = async (id) => {
    const nextCustom = custom.filter((s) => s.id !== id);
    const nextUrls = { ...urls }; delete nextUrls[id];
    setCustom(nextCustom); setUrls(nextUrls);
    try { await saveMessageSettings({ customSites: [...others, ...nextCustom], messageUrls: nextUrls }); } catch { /* */ }
  };

  const allIds = [...sites, ...custom.map((s) => s.id)];

  return (
    <>
      {!urlsOnly && (
        <PageHeader title="Chat sign-ins" sub="Sign in to each chat app once on this computer. Set the direct link to each one's messages page so Zoe lands right on the inbox.">
          {saved && <span className="tiny" style={{ color: 'var(--accent-ink)' }}>Saved ✓</span>}
        </PageHeader>
      )}

      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head">
          <h2 className="h2" style={{ fontSize: 15 }}>{title || "Direct link to each app's messages"}</h2>
          <span className="tiny muted">{saved ? <span style={{ color: 'var(--accent-ink)' }}>Saved ✓</span> : "Optional. Leave blank to use the app's normal page."}</span>
        </div>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {sites.map((id) => (
            <li key={id} className="inline between" style={{ gap: 12, padding: '12px 24px', borderTop: '1px solid var(--border-soft)', flexWrap: 'wrap' }}>
              <strong className="small" style={{ flex: '0 0 140px' }}>{names[id] || nameOf[id] || id}</strong>
              <input className="input" type="url" value={urls[id] || ''} onChange={(e) => setUrlFor(id, e.target.value)} onBlur={() => commit(id)}
                placeholder={placeholders[id] || 'https://… messages/inbox URL'} style={{ flex: '1 1 260px', minHeight: 38 }} />
            </li>
          ))}
          {custom.map((s) => (
            <li key={s.id} className="inline between" style={{ gap: 12, padding: '12px 24px', borderTop: '1px solid var(--border-soft)', flexWrap: 'wrap' }}>
              <strong className="small" style={{ flex: '0 0 140px' }}>{s.name} <span className="tiny muted">(added)</span></strong>
              <input className="input" type="url" value={urls[s.id] || ''} onChange={(e) => setUrlFor(s.id, e.target.value)} onBlur={() => commit(s.id)}
                placeholder="https://… inbox URL" style={{ flex: '1 1 220px', minHeight: 38 }} />
              <button type="button" className="btn btn-sm" onClick={() => remove(s.id)}>Remove</button>
            </li>
          ))}
        </ul>
      </section>

      {/* Add a chat site that isn't listed */}
      <section className="card card-pad stack" style={{ '--gap': '10px' }}>
        <div className="stack" style={{ '--gap': '3px' }}>
          <strong className="small">Add a chat site that isn't listed</strong>
          <span className="tiny muted" style={{ lineHeight: 1.45 }}>Enter the app's name and the web address of its messages/inbox page, then sign in to it below.</span>
        </div>
        <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="App name (e.g. Signal)" style={{ flex: '1 1 150px', minHeight: 38 }} />
          <input className="input" type="url" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="Inbox web address" style={{ flex: '2 1 240px', minHeight: 38 }} />
          <button type="button" className="btn btn-sm btn-primary" onClick={add}>Add site</button>
        </div>
        {err && <span className="tiny" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
      </section>

      {/* The real tabs, to actually sign in (listed apps + the ones you added) */}
      {!urlsOnly && <SiteTabs only={allIds} extra={custom} intro="Sign in to each once on this computer (WhatsApp and Telegram use a QR code). Facebook Messenger, Instagram DMs, X and TikTok messages use those same sign-ins." />}
    </>
  );
}
