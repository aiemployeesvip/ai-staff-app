// Notifications: for every site tab, choose whether to get its notifications (a like, a comment, a new
// follower, ...) forwarded to your phone by text, or ignore them. Uses the same phone number as Messages.
import { useEffect, useState } from 'react';
import { PageHeader } from '../components/ui.jsx';
import SITES from '../data/sites.js';
import { href } from '../router.jsx';
import { getChatInbox, saveMessageSettings, getNotifications } from '../api/client.js';

const nameOf = Object.fromEntries(SITES.map((s) => [s.id, s.name]));
// Sites whose notifications Zoe can actually read right now (the rest save your choice for later).
const LIVE_NOTIFS = new Set(['facebook', 'instagram', 'x', 'linkedin', 'tiktok', 'youtube']);

export default function NotificationsTab({ sites = [], memberId }) {
  const [notify, setNotify] = useState({});
  const [phone, setPhone] = useState('');
  const [saved, setSaved] = useState(false);
  const [feed, setFeed] = useState(null);   // live notifications read from the sites: [{ id, name, items }]

  useEffect(() => { getChatInbox().then((d) => { setNotify(d.settings?.notify || {}); setPhone(d.settings?.forwardPhone || ''); }).catch(() => {}); }, []);
  // Live feed from the sites that have a reader, refreshed every 60s.
  useEffect(() => {
    const load = () => getNotifications().then((d) => setFeed(d.apps?.filter((a) => a.items?.length) || [])).catch(() => setFeed([]));
    load(); const t = setInterval(load, 60_000); return () => clearInterval(t);
  }, []);

  const toggle = async (id) => {
    const next = { ...notify, [id]: { ...(notify[id] || {}), forward: !notify[id]?.forward } };
    setNotify(next); setSaved(false);
    try { await saveMessageSettings({ notify: next }); setSaved(true); setTimeout(() => setSaved(false), 1500); } catch { /* keep UI */ }
  };

  const anyOn = Object.values(notify).some((n) => n?.forward);

  return (
    <>
      <PageHeader title="Notifications" sub="Pick which sites text you when something happens — a like, a comment, a new follower. Leave a site off to ignore its notifications.">
        {saved && <span className="tiny" style={{ color: 'var(--accent-ink)' }}>Saved ✓</span>}
      </PageHeader>

      {anyOn && !phone && (
        <div className="small" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--warn-soft)', color: 'var(--warn-ink)', lineHeight: 1.5 }}>
          Add your phone number on the <a href={href('member', memberId || 'zoe', { tab: 'Messages' })} style={{ fontWeight: 600 }}>Messages</a> tab so notifications can be texted to you.
        </div>
      )}

      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head">
          <h2 className="h2" style={{ fontSize: 15 }}>Forward notifications by text</h2>
          <span className="tiny muted">On = texted to you · off = ignored</span>
        </div>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {sites.map((id) => {
            const on = !!notify[id]?.forward;
            return (
              <li key={id} className="inline between" style={{ gap: 12, padding: '12px 24px', borderTop: '1px solid var(--border-soft)' }}>
                <span className="inline" style={{ gap: 8 }}>
                  <strong className="small">{nameOf[id] || id}</strong>
                  {LIVE_NOTIFS.has(id)
                    ? <span className="tiny" style={{ color: 'var(--accent-ink)', background: 'var(--accent-soft)', padding: '1px 7px', borderRadius: 999, fontWeight: 600 }}>Live</span>
                    : <span className="tiny muted" style={{ background: 'var(--surface-2, var(--border-soft))', padding: '1px 7px', borderRadius: 999 }}>Saved for later</span>}
                </span>
                <label className="inline" style={{ gap: 8, cursor: 'pointer', flex: 'none' }}>
                  <span className="tiny" style={{ fontWeight: 600, color: on ? 'var(--accent-ink)' : 'var(--muted)' }}>{on ? 'Forward via text' : 'Ignore'}</span>
                  <input type="checkbox" role="switch" checked={on} onChange={() => toggle(id)} style={{ width: 20, height: 20, accentColor: 'var(--accent)' }} aria-label={`Forward ${nameOf[id] || id} notifications`} />
                </label>
              </li>
            );
          })}
        </ul>
      </section>
      {/* Live notifications read from the sites */}
      {feed && feed.length > 0 && (
        <section className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head">
            <h2 className="h2" style={{ fontSize: 15 }}>Recent notifications</h2>
            <span className="tiny muted">Read live from your signed-in sites</span>
          </div>
          {feed.map((app) => (
            <div key={app.id}>
              <div className="tiny" style={{ fontWeight: 700, padding: '8px 24px 2px', color: 'var(--muted)' }}>{app.name}</div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {app.items.map((n, i) => (
                  <li key={i} className="small" style={{ padding: '8px 24px', borderTop: '1px solid var(--border-soft)', lineHeight: 1.4 }}>{n.text}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      <p className="tiny muted" style={{ padding: '0 4px', lineHeight: 1.5 }}>
        <strong>Live</strong> sites (Facebook, Instagram) are read every couple of minutes and text you on anything new — you need to be signed into them in the posting Chrome. The rest save your choice and switch on as each site's reader is added.
      </p>
    </>
  );
}
