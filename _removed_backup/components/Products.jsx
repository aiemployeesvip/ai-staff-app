// Theo's (Sales Executive) Products tab: describe a product, add photos, tick where to post it.
// The "Where to post" boxes are the same marketplaces as his Site tabs. Nothing is posted until you
// press "Approve & post" and confirm; then each marketplace becomes a browser-agent task (posted in
// your own signed-in tab) and its progress shows on the listing.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { BROWSER_SITES } from '../data/browserAgent.js';
import { MARKETPLACE_IDS } from '../data/sites.js';
import { Icon } from './ui.jsx';
import { shrinkImage as shrink } from './media.js';

const MAX_PHOTOS = 10;
const CONDITIONS = ['New', 'Used – like new', 'Used – good', 'Used – fair', 'For parts or not working'];
const DELIVERY = ['Local pickup', 'Shipping', 'Pickup or shipping'];

// Marketplace notes for selling (BROWSER_SITES' Craigslist note is about job posts)
const NOTES = { craigslist: 'Free for most things you sell yourself. A few categories (like cars) charge a small fee.' };
const MARKETS = MARKETPLACE_IDS.map((id) => {
  const s = BROWSER_SITES.find((b) => b.id === id);
  return { id, name: s?.name || id, note: NOTES[id] || s?.note || '', fees: id === 'craigslist' ? false : !!s?.cost, risk: s?.risk };
});
const marketName = (id) => MARKETS.find((m) => m.id === id)?.name || id;

const STATUS = {
  approval: ['Waiting for your OK', 'gray'],
  queued: ['Waiting to post', 'gray'],
  running: ['Posting…', 'blue'],
  'needs-you': ['Needs you', 'warn'],
  done: ['Posted', 'accent'],
  failed: ['Didn’t post', 'danger'],
  stopped: ['Stopped', 'gray'],
};

const EMPTY = { title: '', description: '', price: '', condition: CONDITIONS[0], quantity: '1', category: '', delivery: DELIVERY[0], area: '', photos: [], sites: [] };

/** Badge on the Products tab: listing posts that need you. */
export const productsNeedingYou = (state) => state.agentTasks.filter((t) => t.listingId && t.status === 'needs-you').length;

/** The text the agent types into each marketplace (and what "Copy" copies). */
export function listingText(l) {
  const price = l.price !== '' ? `$${Number(l.price).toFixed(2).replace(/\.00$/, '')}` : '';
  return [
    l.title,
    [price, l.condition, Number(l.quantity) > 1 ? `${l.quantity} available` : ''].filter(Boolean).join(' · '),
    [l.category, l.delivery, l.area].filter(Boolean).join(' · '),
    '',
    l.description,
  ].join('\n').trim();
}

export default function Products() {
  const { state, actions } = useStore();
  const theo = state.team.find((m) => m.roleId === 'sales')?.name || 'Theo';
  const [f, setF] = useState(EMPTY);
  const [editing, setEditing] = useState(null);      // id of the listing being edited
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const signIn = useSignInStatus();
  const formTop = useRef(null);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggleSite = (id) => setF((x) => ({ ...x, sites: x.sites.includes(id) ? x.sites.filter((s) => s !== id) : [...x.sites, id] }));
  const reset = () => { setF(EMPTY); setEditing(null); setConfirming(false); setError(''); };

  const problems = [
    !f.title.trim() && 'a title',
    (f.price === '' || Number(f.price) < 0 || Number.isNaN(Number(f.price))) && 'a price',
    !f.description.trim() && 'a description',
    !f.photos.length && 'at least one photo',
    !f.sites.length && 'at least one place to post',
  ].filter(Boolean);

  const fields = () => ({ ...f, title: f.title.trim(), description: f.description.trim(), category: f.category.trim(), area: f.area.trim() });
  const saveDraft = () => {
    if (!f.title.trim()) { setError('Give it a title first.'); return; }
    if (editing) actions.updateListing(editing, fields()); else actions.addListing(fields());
    setNote(`Saved “${f.title.trim()}” as a draft.`);
    reset();
  };

  const post = () => {
    const data = fields();
    const listing = editing ? { id: editing, ...data } : actions.addListing(data);
    if (editing) actions.updateListing(editing, data);
    const text = listingText(data);
    for (const site of data.sites) {
      // Photos stay in the app (the agent attaches them from here); the task carries the exact approved text.
      actions.addAgentTask({ site, kind: 'Product listing', title: data.title, content: `${text}\n\n(${data.photos.length} photo${data.photos.length === 1 ? '' : 's'})`, listingId: listing.id, requestedBy: theo }, true);
    }
    actions.updateListing(listing.id, { status: 'posted', postedTo: data.sites });
    setNote(`${theo} is posting “${data.title}” to ${data.sites.map(marketName).join(', ')}. Progress shows on the listing below.`);
    reset();
  };

  const edit = (l) => {
    setF({ ...EMPTY, ...l, sites: l.sites || [] });
    setEditing(l.id); setConfirming(false); setError(''); setNote('');
    formTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const postAgain = (l) => { edit({ ...l, sites: [] }); setEditing(null); setNote('Pick where to post this copy.'); };

  const fees = f.sites.filter((id) => MARKETS.find((m) => m.id === id)?.fees);

  return (
    <div className="stack" style={{ '--gap': '20px' }}>
      <section ref={formTop} aria-labelledby="pr-h" className="card" style={{ scrollMarginTop: 16 }}>
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="pr-h" className="h2">{editing ? 'Edit product' : 'Describe a product'}</h2>
            <span className="small muted">Tell {theo} what you’re selling and where to post it. Nothing goes up until you approve it.</span>
          </div>
          {editing && <button type="button" className="btn btn-sm btn-ghost" onClick={reset}>Cancel editing</button>}
        </div>

        <div className="stack" style={{ padding: '20px 24px', '--gap': '18px' }}>
          <Photos photos={f.photos} onChange={(photos) => setF((x) => ({ ...x, photos }))} />

          <label className="field">
            <span className="field-label">Title</span>
            <input className="input" maxLength={80} placeholder="e.g. Oak dining table with 4 chairs" value={f.title} onChange={set('title')} />
            <span className="tiny muted">{f.title.length}/80 · eBay allows 80 characters, so this fits everywhere.</span>
          </label>

          <label className="field">
            <span className="field-label">Description</span>
            <textarea className="textarea" rows={5} maxLength={4000} value={f.description} onChange={set('description')}
              placeholder="What it is, size, brand, any wear or damage, what’s included, and why you’re selling." />
          </label>

          <div className="inline" style={{ gap: 12, alignItems: 'flex-start' }}>
            <label className="field" style={{ flex: '1 1 120px' }}>
              <span className="field-label">Price ($)</span>
              <input className="input" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" value={f.price} onChange={set('price')} />
            </label>
            <label className="field" style={{ flex: '1 1 90px' }}>
              <span className="field-label">Quantity</span>
              <input className="input" type="number" min="1" step="1" value={f.quantity} onChange={set('quantity')} />
            </label>
            <label className="field" style={{ flex: '2 1 200px' }}>
              <span className="field-label">Condition</span>
              <select className="select" value={f.condition} onChange={set('condition')}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
          </div>

          <div className="inline" style={{ gap: 12, alignItems: 'flex-start' }}>
            <label className="field" style={{ flex: '2 1 200px' }}>
              <span className="field-label">Category <span className="muted">(optional)</span></span>
              <input className="input" placeholder="e.g. Furniture" value={f.category} onChange={set('category')} />
            </label>
            <label className="field" style={{ flex: '1 1 170px' }}>
              <span className="field-label">Delivery</span>
              <select className="select" value={f.delivery} onChange={set('delivery')}>{DELIVERY.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
            <label className="field" style={{ flex: '1 1 170px' }}>
              <span className="field-label">City or ZIP <span className="muted">(optional)</span></span>
              <input className="input" placeholder="Never your street address" value={f.area} onChange={set('area')} />
            </label>
          </div>

          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, '--gap': '10px' }}>
            <legend className="field-label" style={{ marginBottom: 4 }}>Where to post</legend>
            <span className="tiny muted" style={{ marginTop: -4 }}>The same marketplaces as {theo}’s Site tabs. Sign in to each one there first.</span>
            <div className="inline" style={{ gap: 8 }}>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setF({ ...f, sites: MARKETS.map((m) => m.id) })}>Select all</button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setF({ ...f, sites: [] })} disabled={!f.sites.length}>Clear</button>
            </div>
            <div className="grid-auto" style={{ '--min': '240px', gap: 10 }}>
              {MARKETS.map((m) => {
                const on = f.sites.includes(m.id);
                const st = signIn[m.id];
                return (
                  <label key={m.id} className="inline" style={{ gap: 10, alignItems: 'flex-start', flexWrap: 'nowrap', padding: '12px 14px', borderRadius: 12, cursor: 'pointer',
                    border: `1px solid ${on ? 'var(--accent)' : 'var(--border)'}`, background: on ? 'var(--accent-soft)' : 'var(--surface)' }}>
                    <input type="checkbox" checked={on} onChange={() => toggleSite(m.id)} style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--accent)', flex: 'none' }} />
                    <span className="stack" style={{ '--gap': '3px', minWidth: 0 }}>
                      <span className="inline" style={{ gap: 6 }}>
                        <strong className="small">{m.name}</strong>
                        {m.fees && <span className="pill tone-gray">Fees</span>}
                        {st === 'signed-in' && <span className="pill tone-accent">Signed in</span>}
                        {st === 'signed-out' && <span className="pill tone-warn">Not signed in</span>}
                      </span>
                      <span className="tiny muted" style={{ lineHeight: 1.45 }}>{m.note}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {error && <span role="alert" className="small" style={{ color: 'var(--danger-ink)' }}>{error}</span>}

          {confirming ? (
            <div role="alertdialog" aria-labelledby="pr-confirm" className="stack" style={{ '--gap': '10px', padding: 16, borderRadius: 12, background: 'var(--bg)', border: '1px solid var(--border)' }}>
              <strong id="pr-confirm" className="small">Post “{f.title.trim()}” to {f.sites.length} {f.sites.length === 1 ? 'site' : 'sites'}?</strong>
              <span className="small ink2" style={{ lineHeight: 1.5 }}>
                {theo} will post exactly this listing, with {f.photos.length} photo{f.photos.length === 1 ? '' : 's'}, on {f.sites.map(marketName).join(', ')}, using your signed-in Site tabs.
                {fees.length > 0 && <> {fees.map(marketName).join(', ')} charge{fees.length === 1 ? 's' : ''} fees when you list or sell.</>}
                {' '}Price changes and replies to buyers will still wait for your OK.
              </span>
              <div className="inline" style={{ gap: 8 }}>
                <button type="button" className="btn btn-primary" onClick={post}>Yes, post it</button>
                <button type="button" className="btn" onClick={() => setConfirming(false)}>Go back</button>
              </div>
            </div>
          ) : (
            <div className="inline" style={{ gap: 8 }}>
              <button type="button" className="btn btn-primary" onClick={() => { setNote(''); if (problems.length) setError(`Add ${problems.join(', ')} before posting.`); else { setError(''); setConfirming(true); } }}>
                Approve &amp; post{f.sites.length ? ` to ${f.sites.length} ${f.sites.length === 1 ? 'site' : 'sites'}` : ''}
              </button>
              <button type="button" className="btn" onClick={saveDraft}>{editing ? 'Save changes' : 'Save draft'}</button>
            </div>
          )}
          {note && <span role="status" className="small" style={{ color: 'var(--accent-ink)' }}>{note}</span>}
        </div>
      </section>

      {state.listingsError && <div role="alert" className="card card-pad small" style={{ color: 'var(--danger-ink)' }}>{state.listingsError}</div>}
      <Listings listings={state.listings} tasks={state.agentTasks} onEdit={edit} onPostAgain={postAgain}
        onRemove={(l) => { if (window.confirm(`Delete “${l.title}” from this list? Anything already posted stays up on those sites.`)) actions.removeListing(l.id); }}
        onContinue={actions.continueAgentTask} />
    </div>
  );
}

function Photos({ photos, onChange }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const add = async (files) => {
    setErr('');
    const list = [...files].filter((x) => x.type.startsWith('image/'));
    if (list.length < files.length) setErr('Only photos can be added.');
    const room = MAX_PHOTOS - photos.length;
    if (list.length > room) setErr(`Up to ${MAX_PHOTOS} photos. The first ${room} were added.`);
    setBusy(true);
    const out = [];
    for (const file of list.slice(0, Math.max(0, room))) {
      try { out.push(await shrink(file)); } catch (e) { setErr(e.message); }
    }
    setBusy(false);
    onChange([...photos, ...out]);
  };
  const remove = (id) => onChange(photos.filter((p) => p.id !== id));
  const cover = (id) => onChange([photos.find((p) => p.id === id), ...photos.filter((p) => p.id !== id)]);

  return (
    <div className="stack" style={{ '--gap': '8px' }}>
      <span className="field-label">Photos <span className="muted">({photos.length}/{MAX_PHOTOS})</span></span>
      <div
        role="button" tabIndex={0} aria-label="Add photos: drop them here or press to choose"
        onClick={() => input.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        className="stack" style={{ '--gap': '6px', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '26px 16px', borderRadius: 12, cursor: 'pointer',
          border: `2px dashed ${over ? 'var(--accent)' : 'var(--border-strong)'}`, background: over ? 'var(--accent-soft)' : 'var(--bg)' }}>
        <Icon name="upload" size={24} color="var(--accent)" />
        <strong className="small">{busy ? 'Adding photos…' : 'Drop photos here, or click to choose'}</strong>
        <span className="tiny muted">JPG, PNG, HEIC or WebP · up to {MAX_PHOTOS} · the first photo is the cover</span>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>
      {err && <span role="alert" className="tiny" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
      {photos.length > 0 && (
        <ul className="inline" style={{ gap: 10, listStyle: 'none', margin: 0, padding: 0 }} aria-label="Photos added">
          {photos.map((p, i) => (
            <li key={p.id} style={{ position: 'relative', width: 104 }}>
              <img src={p.src} alt={p.name} style={{ width: 104, height: 104, objectFit: 'cover', borderRadius: 10, border: i === 0 ? '2px solid var(--accent)' : '1px solid var(--border)', display: 'block' }} />
              {i === 0
                ? <span className="pill tone-accent" style={{ position: 'absolute', left: 6, bottom: 6, fontSize: 11, padding: '1px 8px' }}>Cover</span>
                : <button type="button" className="btn btn-sm" onClick={() => cover(p.id)} style={{ position: 'absolute', left: 4, bottom: 4, minHeight: 26, padding: '0 8px', fontSize: 11 }}>Make cover</button>}
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => remove(p.id)}
                style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 999, border: 0, background: 'rgba(0,0,0,.6)', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Listings({ listings, tasks, onEdit, onPostAgain, onRemove, onContinue }) {
  const [copied, setCopied] = useState(null);
  const copy = async (l) => {
    try { await navigator.clipboard.writeText(listingText(l)); setCopied(l.id); setTimeout(() => setCopied(null), 2000); } catch { window.prompt('Copy the listing:', listingText(l)); }
  };
  return (
    <section aria-labelledby="pl-h" className="card">
      <div className="card-head">
        <div className="stack" style={{ '--gap': '2px' }}>
          <h2 id="pl-h" className="h2">Your products</h2>
          <span className="small muted">Drafts and what’s been posted where.</span>
        </div>
      </div>
      {!listings.length ? (
        <div className="empty small muted">No products yet. Describe one above.</div>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {listings.map((l) => {
            const mine = tasks.filter((t) => t.listingId === l.id);
            return (
              <li key={l.id} className="inline" style={{ gap: 16, padding: '16px 24px', borderTop: '1px solid var(--border-soft)', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                {l.photos?.[0]
                  ? <img src={l.photos[0].src} alt="" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 10, flex: 'none' }} />
                  : <div aria-hidden="true" style={{ width: 72, height: 72, borderRadius: 10, background: 'var(--bg)', flex: 'none', display: 'grid', placeItems: 'center' }}><Icon name="file" color="var(--muted)" /></div>}
                <div className="stack grow" style={{ '--gap': '8px' }}>
                  <div className="inline between" style={{ gap: 8 }}>
                    <div className="stack" style={{ '--gap': '2px', minWidth: 0 }}>
                      <strong>{l.title}</strong>
                      <span className="tiny muted">{[l.price !== '' && `$${l.price}`, l.condition, `${l.photos?.length || 0} photos`, l.created].filter(Boolean).join(' · ')}</span>
                    </div>
                    <div className="inline" style={{ gap: 4 }}>
                      {l.status === 'draft'
                        ? <button type="button" className="btn btn-sm" onClick={() => onEdit(l)}>Edit &amp; post</button>
                        : <button type="button" className="btn btn-sm" onClick={() => onPostAgain(l)}>Post somewhere else</button>}
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => copy(l)}>{copied === l.id ? 'Copied' : 'Copy text'}</button>
                      <button type="button" className="btn btn-sm btn-ghost btn-text-danger" onClick={() => onRemove(l)}>Delete</button>
                    </div>
                  </div>
                  {l.status === 'draft' && <span className="pill tone-gray" style={{ alignSelf: 'flex-start' }}>Draft · not posted</span>}
                  {mine.length > 0 && (
                    <ul className="stack" style={{ '--gap': '6px', listStyle: 'none', margin: 0, padding: 0 }} aria-label={`Where “${l.title}” is posted`}>
                      {mine.map((t) => {
                        const [label, tone] = STATUS[t.status] || [t.status, 'gray'];
                        return (
                          <li key={t.id} className="stack" style={{ '--gap': '4px' }}>
                            <span className="inline" style={{ gap: 8 }}>
                              <span className="small" style={{ minWidth: 150 }}>{marketName(t.site)}</span>
                              <span className={`pill tone-${tone}`}>{t.status === 'running' && <span className="dot" />}{label}</span>
                              {t.status === 'done' && t.proof?.url && <span className="tiny muted">{t.proof.url}</span>}
                              {t.status === 'needs-you' && <button type="button" className="btn btn-sm" onClick={() => onContinue(t)}>Continue</button>}
                            </span>
                            {t.status === 'needs-you' && t.needsYou && <span className="tiny" style={{ color: 'var(--warn-ink)', lineHeight: 1.45 }}>{t.needsYou}</span>}
                            {t.status === 'failed' && t.error && <span className="tiny" style={{ color: 'var(--danger-ink)', lineHeight: 1.45 }}>{t.error}</span>}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// In the desktop app, show whether you're signed in to each marketplace's Site tab.
function useSignInStatus() {
  const [status, setStatus] = useState({});
  useEffect(() => {
    const desktop = typeof window !== 'undefined' ? window.desktop : null;
    if (!desktop?.isDesktop) return undefined;
    desktop.listSites().then((list) => setStatus(Object.fromEntries(list.map((s) => [s.id, s.status])))).catch(() => {});
    return desktop.onSiteStatus((d) => setStatus((s) => ({ ...s, [d.id]: d.status })));
  }, []);
  return status;
}
