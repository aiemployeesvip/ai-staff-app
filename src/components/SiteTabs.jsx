// Site tabs: real Instagram / Facebook / … tabs shown inside the desktop app (window.desktop from desktop/preload.cjs).
// In a normal browser these sites refuse to load inside another website, so this only appears in the desktop app.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './ui.jsx';

const STATUS = {
  'signed-in': ['Signed in', 'accent'],
  'signed-out': ['Not signed in', 'warn'],
  unknown: ['Open it to check', 'gray'],
};

// only: site ids to show (e.g. the social sites on Zoe's page). intro: the line under the title.
export default function SiteTabs({ only, intro, extra }) {
  const desktop = typeof window !== 'undefined' ? window.desktop : null;
  if (!desktop?.isDesktop) return <NotDesktop />;
  return <Tabs desktop={desktop} only={only} intro={intro} extra={extra} />;
}

function NotDesktop() {
  return (
    <section aria-labelledby="st-h" className="card card-pad inline between" style={{ gap: 16 }}>
      <div className="stack" style={{ '--gap': '4px', flex: '1 1 420px' }}>
        <h2 id="st-h" className="h2">Site tabs</h2>
        <span className="small ink2" style={{ lineHeight: 1.5 }}>
          Sign in to Instagram, Facebook, TikTok and more right inside the app, so your AI team can work in them and you can open your profile any time.
          These tabs work in the <strong>desktop app</strong>, because sites won’t load inside a normal web page.
        </span>
      </div>
      <code className="small" style={{ background: 'var(--bg)', padding: '8px 12px', borderRadius: 8 }}>npm run desktop</code>
    </section>
  );
}

function Tabs({ desktop, only, intro, extra }) {
  const [allSites, setSites] = useState([]);
  // Show an employee's sites in the order chosen for them (e.g. Ava's own website first)
  const sites = only ? only.map((id) => allSites.find((s) => s.id === id)).filter(Boolean) : allSites;
  const [active, setActive] = useState(null);
  const [page, setPage] = useState({});          // id -> { url, title, canGoBack, loading }
  const [look, setLook] = useState(null);        // { id, text, thumbnail } | { id, error } | { id, busy }
  const [big, setBig] = useState(false);
  const [editing, setEditing] = useState(false);   // changing "Your website"'s address
  const panel = useRef(null);
  const cur = sites.find((s) => s.id === active);
  // A site whose address you set yourself (e.g. "Your website") asks for it before opening.
  const needsAddress = !!cur?.custom && (!cur.url || editing);

  const refresh = useCallback(() => desktop.listSites().then(setSites).catch(console.error), [desktop]);
  useEffect(() => {
    // Sites added by address for a role you created: make sure the desktop app knows them
    (async () => {
      const known = new Set((await desktop.listSites()).map((s) => s.id));
      for (const x of extra || []) if (!known.has(x.id)) { try { await desktop.addCustomSite(x.id, x.name, x.url); } catch (e) { console.error(e); } }
      refresh();
    })();
    const offChange = desktop.onSiteChanged((d) => setPage((p) => ({ ...p, [d.id]: d })));
    const offStatus = desktop.onSiteStatus((d) => setSites((list) => list.map((s) => (s.id === d.id ? { ...s, status: d.status } : s))));
    return () => { offChange(); offStatus(); desktop.hideSites(); };
  }, [desktop, refresh]);

  // Keep the real browser tab exactly over the panel, as the page scrolls or the window resizes.
  const place = useCallback(() => {
    if (!active || !panel.current) return;
    const r = panel.current.getBoundingClientRect();
    desktop.setBounds({ x: r.left, y: r.top, width: r.width, height: r.height });
  }, [active, desktop]);
  useLayoutEffect(() => {
    if (!active || needsAddress || !panel.current) { desktop.hideSites(); return undefined; }
    const r = panel.current.getBoundingClientRect();
    desktop.showSite(active, { x: r.left, y: r.top, width: r.width, height: r.height });
    const ro = new ResizeObserver(place);
    ro.observe(panel.current);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { ro.disconnect(); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [active, big, desktop, place, needsAddress]);

  const open = (id) => { setActive(id); setLook(null); setEditing(false); };
  const close = () => { setActive(null); desktop.hideSites(); refresh(); };
  const letAiLook = async () => {
    setLook({ id: active, busy: true });
    try { setLook({ id: active, ...(await desktop.look(active)) }); } catch (e) { setLook({ id: active, error: e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }); }
  };
  const signOut = async () => {
    const status = await desktop.signOut(active);
    setSites((list) => list.map((s) => (s.id === active ? { ...s, status } : s)));
  };
  const info = page[active] || {};
  // Sites that share this sign-in (signing out signs out of all of them)
  const shared = cur ? allSites.filter((s) => s.profile === cur.profile && s.id !== cur.id).map((s) => s.name) : [];
  const saveAddress = async (url) => {
    await desktop.setSiteUrl(active, url);
    setEditing(false);
    await refresh();
  };

  return (
    <section aria-labelledby="st-h" className="card" style={{ overflow: 'hidden' }}>
      <div className="card-head">
        <div className="stack" style={{ '--gap': '2px' }}>
          <h2 id="st-h" className="h2">Site tabs</h2>
          <span className="small muted">{intro || 'Sign in once on this computer. Your AI team works in these tabs, and you can open any of them to check your profile.'}</span>
        </div>
        <span className="pill tone-accent"><span className="dot" />Desktop app</span>
      </div>

      <div role="tablist" aria-label="Sites" className="inline" style={{ gap: 6, padding: '12px 16px', borderBottom: '1px solid var(--border-soft)' }}>
        {sites.map((s) => {
          const [label, tone] = STATUS[s.status] || STATUS.unknown;
          return (
            <button key={s.id} type="button" role="tab" aria-selected={active === s.id} onClick={() => open(s.id)}
              className="chip chip-sm" style={active === s.id ? { background: 'var(--ink)', color: '#fff', borderColor: 'var(--ink)' } : undefined}
              title={label}>
              <span className={`dot tone-${tone}`} style={{ width: 8, height: 8, borderRadius: 999, display: 'inline-block', marginRight: 6, background: tone === 'accent' ? 'var(--accent)' : tone === 'warn' ? '#D97706' : '#9CA3AF' }} />
              {s.name}
            </button>
          );
        })}
      </div>

      {!active ? (
        <div className="empty small muted">Pick a site to open it here. Sign in like you normally would; it stays signed in on this computer.</div>
      ) : needsAddress ? (
        <AddressForm site={cur} onSave={saveAddress} onCancel={cur.url ? () => setEditing(false) : null} />
      ) : (
        <>
          <div className="inline" style={{ gap: 8, padding: '8px 16px', borderBottom: '1px solid var(--border-soft)', flexWrap: 'nowrap' }}>
            <button type="button" className="btn btn-sm btn-ghost" aria-label="Back" disabled={!info.canGoBack} onClick={() => desktop.navigate(active, 'back')}><Icon name="back" size={16} /></button>
            <button type="button" className="btn btn-sm btn-ghost" aria-label="Reload" onClick={() => desktop.navigate(active, 'reload')}>↻</button>
            <button type="button" className="btn btn-sm btn-ghost" aria-label="Home" onClick={() => desktop.navigate(active, 'home')}>⌂</button>
            <span className="tiny muted grow" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{info.loading ? 'Loading… ' : ''}{info.url || cur?.url}</span>
            <span className={`pill tone-${(STATUS[cur?.status] || STATUS.unknown)[1]}`}>{(STATUS[cur?.status] || STATUS.unknown)[0]}</span>
            <button type="button" className="btn btn-sm" onClick={letAiLook} disabled={look?.busy}>{look?.busy ? 'GUI-Owl is looking…' : 'Let the AI look'}</button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setBig(!big)}>{big ? 'Smaller' : 'Bigger'}</button>
            {cur?.custom && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEditing(true)}>Change address</button>}
            <button type="button" className="btn btn-sm btn-ghost btn-text-danger" onClick={signOut}
              title={shared.length ? `Also signs out of ${shared.join(', ')} (same sign-in)` : undefined}>Sign out</button>
            <button type="button" className="btn btn-sm btn-ghost" aria-label="Close tab" onClick={close}><Icon name="close" size={16} /></button>
          </div>
          {/* The real site is drawn by the desktop app exactly over this box. */}
          <div ref={panel} aria-label={`${cur?.name} tab`} style={{ height: big ? 'calc(100vh - 140px)' : 560, background: 'var(--surface-2)' }} />
          {look?.id === active && !look.busy && (
            <div className="inline" style={{ gap: 14, padding: 16, alignItems: 'flex-start', flexWrap: 'nowrap', borderTop: '1px solid var(--border-soft)' }}>
              {look.thumbnail && <img src={look.thumbnail} alt={`What GUI-Owl saw on ${cur?.name}`} style={{ width: 180, borderRadius: 8, border: '1px solid var(--border)' }} />}
              <div className="stack" style={{ '--gap': '4px' }}>
                <span className="label-caps">What the AI sees</span>
                <span className="small" style={{ lineHeight: 1.55, color: look.error ? 'var(--danger-ink)' : undefined }}>{look.error || look.text || '(GUI-Owl didn’t say anything)'}</span>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function AddressForm({ site, onSave, onCancel }) {
  const [value, setValue] = useState(site.url || '');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try { await onSave(value); } catch (err) { setError(String(err.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); }
  };
  return (
    <form onSubmit={submit} className="stack" style={{ padding: 24, '--gap': '10px', maxWidth: 560 }}>
      <label className="field">
        <span className="field-label">{site.name}: what’s the address?</span>
        <input className="input" type="url" placeholder="https://www.yourbusiness.com" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
      </label>
      <span className="tiny muted">Saved on this computer. You can change it any time.</span>
      {error && <span role="alert" className="small" style={{ color: 'var(--danger-ink)' }}>{error}</span>}
      <div className="inline" style={{ gap: 8 }}>
        <button type="submit" className="btn btn-primary" disabled={!value.trim()}>Open it</button>
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
