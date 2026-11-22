// Site tabs + "Add a site": the normal site tabs for this employee, plus a form to add any other
// website (name + address) and sign into it — in case the one they use isn't in our list. Added sites
// are saved on the backend and opened as real tabs via the desktop app.
import { useEffect, useState } from 'react';
import SiteTabs from '../components/SiteTabs.jsx';
import { getChatInbox, saveMessageSettings } from '../api/client.js';

const slug = (s) => 'custom-' + String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);

export default function ManagedSiteTabs({ only = [], intro }) {
  const [custom, setCustom] = useState([]);
  const [others, setOthers] = useState([]);   // the chat-kind custom sites, preserved on save
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => { getChatInbox().then((d) => { const all = d.settings?.customSites || []; setCustom(all.filter((x) => x.kind !== 'chat')); setOthers(all.filter((x) => x.kind === 'chat')); }).catch(() => {}); }, []);

  const add = async () => {
    setErr('');
    const n = name.trim(); let u = url.trim();
    if (!n || !u) { setErr('Add a name and a web address.'); return; }
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try { new URL(u); } catch { setErr("That web address doesn't look right."); return; }
    const site = { id: slug(n) + '-' + Math.random().toString(36).slice(2, 6), name: n, url: u, kind: 'site' };
    const next = [...custom, site];
    setCustom(next); setName(''); setUrl('');
    try { await saveMessageSettings({ customSites: [...others, ...next] }); } catch { /* keep UI */ }
  };
  const remove = async (id) => { const next = custom.filter((s) => s.id !== id); setCustom(next); try { await saveMessageSettings({ customSites: [...others, ...next] }); } catch { /* */ } };

  const allIds = [...only, ...custom.map((s) => s.id)];

  return (
    <>
      <SiteTabs only={allIds} extra={custom} intro={intro} />

      <section className="card card-pad stack" style={{ '--gap': '10px' }}>
        <div className="stack" style={{ '--gap': '3px' }}>
          <strong className="small">Add another site</strong>
          <span className="tiny muted" style={{ lineHeight: 1.45 }}>Don't see a site you use? Add it here, then sign in to it like the others.</span>
        </div>
        <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Site name (e.g. Nextdoor)" style={{ flex: '1 1 160px', minHeight: 38 }} />
          <input className="input" type="url" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="Web address" style={{ flex: '2 1 240px', minHeight: 38 }} />
          <button type="button" className="btn btn-sm btn-primary" onClick={add}>Add site</button>
        </div>
        {err && <span className="tiny" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
        {custom.length > 0 && (
          <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
            {custom.map((s) => (
              <span key={s.id} className="inline" style={{ gap: 6, padding: '4px 8px 4px 12px', borderRadius: 999, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                <span className="tiny" style={{ fontWeight: 600 }}>{s.name}</span>
                <button type="button" className="btn btn-xs btn-ghost" aria-label={`Remove ${s.name}`} onClick={() => remove(s.id)} style={{ padding: '0 4px' }}>×</button>
              </span>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
