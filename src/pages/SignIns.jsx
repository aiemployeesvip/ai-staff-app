// Setup → Sign-ins: one place to see which accounts are signed in across all your employees' Site tabs,
// back them up (so a reinstall doesn't log you out of everything), restore them, and refresh them so they
// don't go idle. Signing in itself happens on each employee's Site tabs (the real browser view).
// This whole page only does anything in the desktop app.
import { useEffect, useMemo, useState } from 'react';
import { PageHeader, Icon } from '../components/ui.jsx';
import { ROLE_SITES } from './Member.jsx';
import SITES from '../data/sites.js';
import { TEAM } from '../data/mockData.js';
import { href } from '../router.jsx';
import { capFor, LOGIN_NAME, loadCaps, saveCaps } from '../data/capabilities.js';
import ChatSignins from './ChatSignins.jsx';
import { getSignins, openSignin } from '../api/client.js';
// Only the accounts the team uses (the hired roles' sites) — social, messaging, email.
const ALLOWED_SITES = new Set(Object.values(ROLE_SITES).flatMap((r) => r.sites));

// Which employee's Site tabs let you sign in to each account (first match wins).
const siteToMember = (() => {
  const map = {};
  for (const [roleId, { sites }] of Object.entries(ROLE_SITES)) {
    const member = TEAM.find((t) => t.roleId === roleId);
    if (!member) continue;
    for (const id of sites) if (!map[id]) map[id] = member;
  }
  return map;
})();
const siteInfo = Object.fromEntries(SITES.map((s) => [s.id, s]));
// Only show accounts your team actually uses (the sites belonging to the hired roles), not every site.

// Logins that sign in the supported way (OAuth in your normal browser), not via a Site tab.
// These show up in the "Connect Google" card above the account list, not as a sign-in row.
const OAUTH_LOGINS = new Set(['google']);

// Google blocks sign-in inside embedded browser tabs, so Google (Calendar, Gmail, YouTube,
// Ads) connects the way Google supports: a secure sign-in in your normal browser. One click
// here opens that, then the AI reaches those services through Google's official APIs.
function GoogleConnect({ desktop }) {
  const [st, setSt] = useState(null);     // { configured, connected, email }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [test, setTest] = useState(null); // result of the read-only Calendar test
  const load = () => { if (desktop.google) desktop.google.status().then(setSt).catch(() => setSt({ configured: false, connected: false })); };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Old Electron session (preload not reloaded): tell the user to restart instead of hiding Google.
  if (!desktop.google) {
    return (
      <section className="card card-pad stack" style={{ '--gap': '8px', borderLeft: '3px solid var(--warn-ink)' }}>
        <strong className="small">Google (Calendar, Gmail, YouTube, Ads)</strong>
        <span className="tiny muted" style={{ lineHeight: 1.45 }}>
          Fully quit and reopen the app to turn on Google sign-in (the app was updated while it was open).
        </span>
        <button type="button" className="btn btn-sm btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => desktop.relaunch?.()}>Restart the app</button>
      </section>
    );
  }

  const connect = async () => {
    setBusy(true); setErr(null);
    try { await desktop.google.connect(); await load(); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const disconnect = async () => {
    if (!window.confirm('Disconnect Google? The AI will stop being able to use Calendar, Gmail, YouTube and Ads until you reconnect.')) return;
    setBusy(true); setErr(null);
    try { await desktop.google.disconnect(); await load(); setTest(null); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const runTest = async () => {
    setBusy(true); setErr(null); setTest(null);
    try {
      const events = await desktop.google.call('calendar', 'list', { max: 5 });
      setTest(events.length
        ? `Calendar works. Next up: ${events.map((e) => e.title).slice(0, 3).join(', ')}${events.length > 3 ? '…' : ''}`
        : 'Calendar works. No upcoming events on your calendar.');
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <section className="card card-pad stack" style={{ '--gap': '10px', borderLeft: '3px solid var(--accent)' }}>
      <div className="inline between" style={{ gap: 12, flexWrap: 'nowrap' }}>
        <span className="stack" style={{ '--gap': '3px', minWidth: 0 }}>
          <strong className="small">Google (Calendar, Gmail, YouTube, Ads)</strong>
          <span className="tiny muted" style={{ lineHeight: 1.45 }}>
            {st?.connected
              ? <>Connected{st.email ? <> as <strong>{st.email}</strong></> : ''}. The AI reaches these through Google's official APIs.</>
              : <>Google won't let you sign in inside an app tab. Connect here instead — it opens Google's real sign-in in your normal browser.</>}
          </span>
        </span>
        <span className="inline" style={{ gap: 8, flex: 'none' }}>
          {st && !st.configured
            ? <span className="pill tone-gray">Needs setup</span>
            : st?.connected
              ? <>
                  <span className="pill tone-accent">Connected</span>
                  <button type="button" className="btn btn-sm" disabled={busy} onClick={runTest}>{busy ? 'Checking…' : 'Test'}</button>
                  <button type="button" className="btn btn-sm" disabled={busy} onClick={disconnect}>Disconnect</button>
                </>
              : <button type="button" className="btn btn-sm btn-primary" disabled={busy || !st} onClick={connect}>{busy ? 'Opening browser…' : 'Connect Google'}</button>}
        </span>
      </div>
      {st && !st.configured && (
        <span className="tiny" style={{ lineHeight: 1.5, padding: '8px 10px', borderRadius: 8, background: 'var(--bg)', border: '1px solid var(--border)' }}>
          One-time setup: create a free "Desktop app" OAuth client in Google Cloud Console and add its client id. Steps are in <code>desktop/GOOGLE_OAUTH_SETUP.md</code>.
        </span>
      )}
      {test && <span className="tiny" style={{ color: 'var(--accent-ink)', lineHeight: 1.5 }}>{test}</span>}
      {err && <span className="tiny" style={{ color: 'var(--danger-ink)', lineHeight: 1.5 }}>{err}</span>}
    </section>
  );
}

// Sign-ins now happen in the AI browser -- the same Chrome Zoe posts and reads messages in. Each
// "Sign in" button opens that site there; the status comes from the AI browser itself (live).
function AccountSignins() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const load = () => getSignins().then(setData).catch((e) => setData({ ok: false, reason: e.message, accounts: [] }));
  useEffect(() => { load(); const t = setInterval(load, 4000); return () => clearInterval(t); }, []);
  const open = async (id) => { setBusy(id); setErr(''); try { await openSignin(id); } catch (e) { setErr(e.message); } setBusy(''); };
  const accounts = data?.accounts || [];
  const done = accounts.filter((a) => a.signedIn).length;
  return (
    <>
      <PageHeader title="Sign-ins" sub={data ? `Signed in to ${done} of ${accounts.length}. Sign in once to each account you use -- it stays signed in.` : 'Checking your accounts…'} />
      <section className="card card-pad stack" style={{ '--gap': '6px' }}>
        <span className="small ink2" style={{ lineHeight: 1.5 }}>
          Click <strong>Sign in</strong> and the site opens in the <strong>AI browser</strong> (the separate Chrome window Zoe works in). Sign in there like normal -- this page turns green by itself. Skip any you don't use.
        </span>
        {data && data.ok === false && <span className="small" style={{ color: 'var(--warn-ink)' }}>{data.reason || "The AI browser isn't running."} Restart the app to open it.</span>}
        {err && <span className="small" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
      </section>
      <section className="card" style={{ overflow: 'hidden' }}>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {accounts.map((a, i) => {
            const tone = a.signedIn ? 'var(--accent)' : a.signedIn === false ? 'var(--warn-ink, #b45309)' : 'var(--muted)';
            return (
              <li key={a.id} className="inline between" style={{ gap: 12, padding: '10px 20px', borderTop: i ? '1px solid var(--border-soft)' : 'none', flexWrap: 'nowrap' }}>
                <span className="inline" style={{ gap: 10 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 999, background: tone, flex: 'none' }} />
                  <strong className="small">{a.name}</strong>
                </span>
                <span className="inline" style={{ gap: 10, flex: 'none' }}>
                  <span className="tiny" style={{ color: tone, fontWeight: 600 }}>{a.signedIn ? 'Signed in' : a.signedIn === false ? 'Not signed in' : 'Open it to check'}</span>
                  <button type="button" className={`btn btn-sm${a.signedIn ? '' : ' btn-primary'}`} disabled={busy === a.id || data?.ok === false} onClick={() => open(a.id)}>{a.signedIn ? 'Open' : 'Sign in'}</button>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

export default function SignIns() {
  const desktop = typeof window !== 'undefined' ? window.desktop : null;
  return (
    <>
      <AccountSignins />
      {desktop?.google && <GoogleConnect desktop={desktop} />}
    </>
  );
}

// (Older: sign-ins inside the desktop app's own tabs. Not used -- those sign-ins weren't the AI browser's.)
function Live({ desktop }) {
  const [sites, setSites] = useState([]);
  const [filter, setFilter] = useState('all');   // all | in | out
  const [query, setQuery] = useState('');         // search box: account name, employee or permission
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState(null);         // { text, tone, restart? }
  const [dropped, setDropped] = useState([]);     // accounts that just logged out while you're here
  const [keepAlive, setKeepAlive] = useState(null); // { enabled, lastRun }

  const load = () => desktop.listSites().then((all) => setSites(all.filter((s) => ALLOWED_SITES.has(s.id)))).catch(() => {});
  useEffect(() => {
    load();
    desktop.getKeepAlive?.().then(setKeepAlive).catch(() => {});
    const off1 = desktop.onSiteStatus((d) => setSites((list) => list.map((s) => (s.id === d.id ? { ...s, status: d.status } : s))));
    const off2 = desktop.onNeedsLogin?.((d) => setDropped((x) => (x.some((y) => y.id === d.id) ? x : [...x, d])));
    const off3 = desktop.onKeepAlive?.((d) => { setKeepAlive(d); load(); });
    return () => { off1?.(); off2?.(); off3?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleKeepAlive = async () => { try { setKeepAlive(await desktop.setKeepAlive(!keepAlive?.enabled)); } catch { /* ignore */ } };
  const lastRunText = keepAlive?.lastRun ? new Date(keepAlive.lastRun).toLocaleString() : null;

  // Count by shared sign-in (the 6 Google tabs are one account), not by tab.
  const profiles = useMemo(() => {
    const m = new Map();
    for (const s of sites) {
      if (!m.has(s.profile)) m.set(s.profile, 'signed-out');
      if (s.status === 'signed-in') m.set(s.profile, 'signed-in');
      else if (s.status === 'unknown' && m.get(s.profile) !== 'signed-in') m.set(s.profile, m.get(s.profile) === 'signed-out' ? 'unknown' : m.get(s.profile));
    }
    return m;
  }, [sites]);
  const signedIn = [...profiles.values()].filter((v) => v === 'signed-in').length;
  const total = profiles.size;

  const run = async (label, fn) => {
    setBusy(label); setNote(null);
    try { return await fn(); } catch (e) { setNote({ text: e.message, tone: 'danger' }); } finally { setBusy(''); await load(); }
  };
  const backup = () => run('backup', async () => {
    const r = await desktop.backupSessions();
    if (!r?.canceled) setNote({ text: `Backed up ${r.count} sign-in${r.count === 1 ? '' : 's'} to ${r.path}. Keep that folder private — it contains your logged-in sessions.`, tone: 'accent' });
  });
  const restore = () => {
    if (!window.confirm('Restore sign-ins from a backup? This replaces the accounts currently signed in on this computer.')) return;
    run('restore', async () => {
      const r = await desktop.restoreSessions();
      if (!r?.canceled) setNote({ text: `Restored ${r.restored} sign-in${r.restored === 1 ? '' : 's'}. Restart the app to use them.`, tone: 'accent', restart: true });
    });
  };
  const refresh = () => run('refresh', async () => {
    const r = await desktop.refreshSessions();
    setNote({ text: `Refreshed ${r.refreshed} sign-in${r.refreshed === 1 ? '' : 's'} so they stay active.`, tone: 'accent' });
    setDropped([]);
  });

  // One row per LOGIN (shared sign-in), not per tab — so we only ask you to sign in once per account.
  // The desktop already shares one browser profile across tabs with the same `profile`.
  const logins = useMemo(() => {
    const by = new Map();
    for (const s of sites) {
      const key = s.profile || s.id;
      if (OAUTH_LOGINS.has(key)) continue;   // Google signs in via the Connect card, not a Site tab
      if (!by.has(key)) by.set(key, []);
      by.get(key).push(s);
    }
    let entries = [...by.entries()].map(([key, tabs]) => {
      const status = tabs.some((s) => s.status === 'signed-in') ? 'signed-in'
        : tabs.some((s) => s.status === 'unknown') ? 'unknown' : 'signed-out';
      const name = LOGIN_NAME[key] || [...tabs].sort((a, b) => a.name.length - b.name.length)[0].name;
      const caps = [...new Set(tabs.map((s) => capFor(s.id)))];
      // Open a tab to sign in: prefer one that isn't signed in yet, and one tied to a hired employee.
      const openTab = tabs.find((s) => s.status !== 'signed-in' && siteToMember[s.id]) || tabs.find((s) => siteToMember[s.id]) || tabs[0];
      const member = siteToMember[openTab.id];
      return { key, name, status, caps, member };
    });
    entries = entries.filter((e) => filter === 'all' || (filter === 'in' ? e.status === 'signed-in' : e.status !== 'signed-in'));
    const q = query.trim().toLowerCase();
    if (q) entries = entries.filter((e) => [e.name, e.key, e.member?.name, e.member?.role, ...e.caps]
      .some((v) => String(v || '').toLowerCase().includes(q)));
    // Needs-attention first (not signed in), then alphabetical.
    entries.sort((a, b) => (a.status === 'signed-in') - (b.status === 'signed-in') || a.name.localeCompare(b.name));
    return entries;
  }, [sites, filter, query]);

  const [caps, setCaps] = useState(loadCaps);
  const capOn = (login, cap) => caps[`${login}:${cap}`] !== false;
  const toggleCap = (login, cap) => {
    const key = `${login}:${cap}`;
    const next = { ...caps, [key]: !capOn(login, cap) };
    setCaps(next); saveCaps(next);
  };

  const STATUS = { 'signed-in': ['Signed in', 'accent'], 'signed-out': ['Not signed in', 'warn'], unknown: ['Open to check', 'gray'] };

  return (
    <>
      <PageHeader title="Sign-ins" sub={`Your AI team is signed in to ${signedIn} of ${total} accounts. Sign in once on each; the app keeps you logged in.`}>
        <div className="inline" style={{ gap: 6 }}>
          <button type="button" className="btn btn-sm" disabled={!!busy} onClick={refresh}>{busy === 'refresh' ? 'Refreshing…' : 'Refresh sign-ins'}</button>
          <button type="button" className="btn btn-sm" disabled={!!busy} onClick={backup}>{busy === 'backup' ? 'Backing up…' : 'Back up'}</button>
          <button type="button" className="btn btn-sm" disabled={!!busy} onClick={restore}>{busy === 'restore' ? 'Restoring…' : 'Restore'}</button>
        </div>
      </PageHeader>

      {note && (
        <div role="status" className="small" style={{ padding: '12px 14px', borderRadius: 10, lineHeight: 1.5,
          background: note.tone === 'danger' ? 'var(--danger-soft)' : 'var(--accent-soft)', color: note.tone === 'danger' ? 'var(--danger-ink)' : 'var(--accent-ink)' }}>
          {note.text}
          {note.restart && <button type="button" className="btn btn-sm btn-primary" style={{ marginLeft: 12 }} onClick={() => desktop.relaunch()}>Restart now</button>}
        </div>
      )}

      {dropped.length > 0 && (
        <div role="alert" className="small" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--warn-soft)', color: 'var(--warn-ink)', lineHeight: 1.5 }}>
          <strong>Signed out:</strong> {dropped.map((d) => d.name).join(', ')}. Open {dropped.length === 1 ? 'it' : 'them'} below and sign in again so tasks don't fail. Then "Refresh sign-ins" to recheck.
        </div>
      )}

      <GoogleConnect desktop={desktop} />

      <div className="inline small" style={{ gap: 10, padding: '10px 14px', borderRadius: 10, background: 'var(--bg)', border: '1px solid var(--border)', lineHeight: 1.5, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
        <Icon name="check" size={16} strokeWidth={3} style={{ flex: '0 0 auto', marginTop: 2 }} />
        <span><strong>Sign in once per account.</strong> Your sign-ins are saved on this computer only. "Back up" copies them to a folder you choose, so a reinstall or a new computer doesn't log you out of everything. Keep that backup private.</span>
      </div>

      {keepAlive && (
        <label className="card card-pad inline between" style={{ gap: 16, cursor: 'pointer' }}>
          <span className="stack" style={{ '--gap': '3px' }}>
            <strong className="small">Keep sign-ins active automatically</strong>
            <span className="tiny muted" style={{ lineHeight: 1.45 }}>
              About once a day, quietly reload the accounts you're signed in to so they don't log out from sitting idle. Runs only while the app is open.
              {lastRunText && keepAlive.enabled ? ` Last run: ${lastRunText}.` : ''}
            </span>
          </span>
          <input type="checkbox" role="switch" checked={!!keepAlive.enabled} onChange={toggleKeepAlive}
            style={{ width: 22, height: 22, accentColor: 'var(--accent)', flex: 'none' }} aria-label="Keep sign-ins active automatically" />
        </label>
      )}

      <div className="inline" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Search sign-ins (account, employee, permission)" aria-label="Search sign-ins"
          style={{ flex: '1 1 260px', maxWidth: 360 }} />
        <div role="group" aria-label="Filter" className="inline" style={{ gap: 6 }}>
          {[['all', 'All accounts'], ['in', 'Signed in'], ['out', 'Not signed in']].map(([v, l]) => (
            <button key={v} type="button" className="chip chip-sm" aria-pressed={filter === v} onClick={() => setFilter(v)}>{l}</button>
          ))}
        </div>
        <span className="small muted" role="status" aria-live="polite">
          {logins.length} {logins.length === 1 ? 'sign-in' : 'sign-ins'}{query.trim() ? ` match "${query.trim()}"` : ' total'}
        </span>
      </div>

      {logins.length === 0 ? (
        <div className="empty small muted">No sign-ins match{query.trim() ? ` "${query.trim()}"` : ' this filter'}.</div>
      ) : (
        <section className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head">
            <h2 className="h2" style={{ fontSize: 15 }}>Accounts</h2>
            <span className="tiny muted">Tick what each AI employee may do on that account.</span>
          </div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {logins.map((acc) => {
              const [label, tone] = STATUS[acc.status] || STATUS.unknown;
              return (
                <li key={acc.key} className="stack" style={{ gap: 10, padding: '14px 24px', borderTop: '1px solid var(--border-soft)' }}>
                  <div className="inline between" style={{ gap: 12, flexWrap: 'nowrap' }}>
                    <span className="inline" style={{ gap: 10, minWidth: 0 }}>
                      <span className={`dot tone-${tone}`} style={{ width: 9, height: 9, borderRadius: 999, flex: 'none', background: tone === 'accent' ? 'var(--accent)' : tone === 'warn' ? 'var(--warn-ink)' : 'var(--muted)' }} />
                      <strong className="small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{acc.name}</strong>
                    </span>
                    <span className="inline" style={{ gap: 10, flex: 'none' }}>
                      <span className={`pill tone-${tone}`}>{label}</span>
                      {acc.member && <a className="btn btn-sm btn-ghost" href={href('member', acc.member.id, { tab: 'Site tabs' })}>{acc.status === 'signed-in' ? 'Open' : 'Sign in'} →</a>}
                    </span>
                  </div>
                  {acc.caps.length > 0 && (
                    <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
                      {acc.caps.map((cap) => (
                        <label key={cap} className="inline" style={{ gap: 6, padding: '4px 10px', borderRadius: 999, border: '1px solid var(--border)', background: capOn(acc.key, cap) ? 'var(--accent-soft)' : 'transparent', cursor: 'pointer' }}>
                          <input type="checkbox" checked={capOn(acc.key, cap)} onChange={() => toggleCap(acc.key, cap)}
                            style={{ width: 15, height: 15, accentColor: 'var(--accent)', cursor: 'pointer' }} aria-label={`${acc.name}: ${cap}`} />
                          <span className="tiny" style={{ fontWeight: 600, color: capOn(acc.key, cap) ? 'var(--accent-ink)' : 'var(--muted)' }}>{cap}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Direct links to each chat app's messages + add a custom site (moved here from Chat sign-ins) */}
      <ChatSignins sites={ROLE_SITES.messenger.sites} urlsOnly />
    </>
  );
}
