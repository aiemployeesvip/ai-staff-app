// Maya's Groceries chat: groceries, coupons and the list.
//  · "add milk, eggs and 2 lbs chicken"   → straight onto the Grocery list (no AI needed)
//  · "remove milk"                        → off the list
//  · "any deals on coffee?" / "check prices on my list" → real prices and sales at your Kroger store (official API),
//                                            plus where to clip coupons. Never made-up prices or coupons.
//  · "plan dinners for the week"           → the AI you connected suggests items you can add with one click
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import * as api from '../api/client.js';
import { COUPON_PAGES, isDealQuestion, parseAdd, parseItem, parseRemove, splitItems, storeSearches } from '../data/groceries.js';
import { Bubble } from './BetLines.jsx';
import { listText } from './GroceryList.jsx';

const money = (n) => `$${Number(n).toFixed(2)}`;
const goList = () => { window.location.hash = '#/member/maya?tab=Grocery+list'; };

// Starter lists (used in sample mode, and as a quick answer for these common asks)
const STARTERS = {
  tacos: ['Ground beef | 2 lb', 'Taco shells | 2 boxes', 'Shredded cheese | 1 bag', 'Lettuce', 'Tomatoes | 3', 'Sour cream', 'Salsa | 1 jar', 'Limes | 3', 'Avocados | 3'],
  spaghetti: ['Spaghetti | 2 lb', 'Pasta sauce | 2 jars', 'Ground beef | 1 lb', 'Parmesan', 'Garlic bread', 'Salad mix'],
  breakfast: ['Eggs | 2 dozen', 'Bacon | 2 packs', 'Bread', 'Butter', 'Orange juice', 'Bananas', 'Coffee'],
  'office snacks': ['Granola bars | 2 boxes', 'Trail mix', 'Popcorn', 'Fresh fruit', 'Sparkling water | 2 cases', 'Coffee', 'Creamer'],
  bbq: ['Burger patties | 3 lb', 'Hot dogs | 2 packs', 'Hamburger buns | 2 packs', 'Hot dog buns', 'Corn on the cob | 8', 'Chips | 3 bags', 'Soda | 2 cases', 'Ketchup', 'Mustard'],
};
const starterFor = (t) => Object.keys(STARTERS).find((k) => new RegExp(`\\b${k}`, 'i').test(t));
const fromLines = (lines) => lines.map((l) => { const [name, qty] = l.split('|').map((x) => x.trim()); return { ...parseItem(name), ...(qty ? { qty } : {}) }; });

/** Items a deals question is about: "any coupons on coffee and milk?" → coffee, milk. Otherwise the open list. */
function dealItems(text, list) {
  const m = String(text).match(/\b(?:on|for)\s+(?!my\b|the list\b|our\b)(.+?)[?.!]*$/i);
  if (m && !/\b(list|everything)\b/i.test(m[1])) return splitItems(m[1].replace(/\b(this week|today|right now|at kroger)\b/ig, '')).map((i) => i.name);
  return list.filter((i) => !i.done).map((i) => i.name);
}

export default function GroceryChat() {
  const { state, actions } = useStore();
  const live = !api.usingMockData;
  const [kroger, setKroger] = useState(live ? null : { connected: false });
  const [msgs, setMsgs] = useState([{ role: 'assistant', content: 'Hi, I’m Maya. Tell me what to add (“add milk, eggs and 2 lbs chicken”), ask about deals (“any coupons on coffee?”, “check prices on my list”), or ask me to plan meals. Your list is on the Grocery list tab.' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { if (live) api.getKroger().then(setKroger).catch(() => setKroger({ connected: false })); }, [live]);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [msgs.length]);
  const say = (m) => setMsgs((all) => [...all, { role: 'assistant', ...m }]);

  const send = async (e) => {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setText('');
    setMsgs((m) => [...m, { role: 'user', content: q }]);

    const rm = parseRemove(q);
    if (rm) {
      const names = state.groceryList.filter((i) => rm.some((r) => i.name.toLowerCase().includes(r))).map((i) => i.name);
      actions.removeGroceries((i) => rm.some((r) => i.name.toLowerCase().includes(r)));
      say({ content: names.length ? `Took ${names.join(', ')} off the list.` : 'I didn’t find that on the list.', listLink: true });
      return;
    }
    const adds = parseAdd(q);
    if (adds?.length && !isDealQuestion(q)) {
      const added = actions.addGroceries(adds, 'You');
      const dupes = adds.length - added.length;
      say({ content: added.length ? `Added ${added.map((i) => `${i.qty ? `${i.qty} ` : ''}${i.name} (${i.aisle})`).join(', ')}.${dupes ? ` ${dupes} already on the list.` : ''}` : 'Those are already on the list.', listLink: true });
      return;
    }

    setBusy(true);
    try {
      if (isDealQuestion(q)) {
        const items = dealItems(q, state.groceryList);
        if (!items.length) { say({ content: 'Which items? Add some to the list first, or ask like “any deals on coffee and eggs?”.' }); return; }
        if (live && kroger?.connected) {
          const r = await api.groceryPrices(items);
          const sale = r.results.filter((x) => x.products[0]?.promo);
          say({
            content: `Prices at ${r.store?.name || 'your Kroger store'}${r.store?.address ? ` (${r.store.address})` : ''}: ${sale.length ? `${sale.length} of ${r.results.length} on sale. ${sale.map((x) => `${x.item}: ${money(x.products[0].promo)} (was ${money(x.products[0].regular)})`).join('; ')}.` : 'nothing on sale right now.'} Clip store coupons and check Ibotta before you shop.`,
            prices: r.results, coupons: true,
          });
        } else {
          say({
            content: `${live ? 'Connect Kroger below and I’ll show real prices and sales at your store.' : 'In sample mode I can’t see real prices, so I won’t make any up.'} Here’s where to look for ${items.slice(0, 4).join(', ')}${items.length > 4 ? '…' : ''}: search each store, or clip digital coupons:`,
            searches: items.slice(0, 6), coupons: true,
          });
        }
        return;
      }
      const starter = starterFor(q);
      if (live) {
        const r = await api.aiChat({
          role: 'groceries', context: `Grocery list:\n${listText(state.groceryList) || '(empty)'}`,
          messages: [...msgs.filter((m) => m.role !== 'error').slice(1).map((m) => ({ role: m.role, content: m.content })), { role: 'user', content: q }].slice(-10),
        });
        const lines = r.text.split('\n');
        const suggest = fromLines(lines.filter((l) => /^\s*ADD:/i.test(l)).map((l) => l.replace(/^\s*ADD:\s*/i, '')));
        say({ content: lines.filter((l) => !/^\s*ADD:/i.test(l)).join('\n').trim() || 'Here are items for that:', by: r.by, suggest });
      } else if (starter) {
        say({ content: `A starter list for ${starter}. Add what you need:`, suggest: fromLines(STARTERS[starter]), sample: true });
      } else {
        say({ content: 'In sample mode I can add and remove items, make starter lists (tacos, spaghetti, breakfast, office snacks, BBQ) and point you to coupons. Start the backend and connect an AI for meal plans and anything else.', sample: true });
      }
    } catch (x) {
      setMsgs((m) => [...m, { role: 'error', content: x.message }]);
    } finally { setBusy(false); }
  };

  const addSuggested = (m, items) => {
    const added = actions.addGroceries(items, 'Maya');
    setMsgs((all) => all.map((x) => (x === m ? { ...x, addedNames: [...(x.addedNames || []), ...items.map((i) => i.name)] } : x)));
    return added;
  };

  return (
    <div className="stack" style={{ '--gap': '20px' }}>
      <section aria-labelledby="gc-h" className="card">
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="gc-h" className="h2">Groceries</h2>
            <span className="small muted">Groceries, coupons and your list. {state.groceryList.filter((i) => !i.done).length} items on the list. Maya never checks out without your OK.</span>
          </div>
          <button type="button" className="btn btn-sm" onClick={goList}>Open the list</button>
        </div>
        <div className="stack" style={{ padding: '16px 24px', '--gap': '14px', maxHeight: 680, overflowY: 'auto' }} aria-live="polite">
          {msgs.map((m, i) => (
            <Bubble key={i} m={m} who="Maya">
              {m.listLink && <button type="button" className="btn btn-sm" onClick={goList}>See the list</button>}
              {m.suggest?.length > 0 && (
                <div className="stack" style={{ '--gap': '6px', width: '100%' }}>
                  <div className="inline" style={{ gap: 6 }}>
                    {m.suggest.map((s) => {
                      const on = m.addedNames?.includes(s.name);
                      return <button key={s.name} type="button" className="chip chip-sm" aria-pressed={on} disabled={on} onClick={() => addSuggested(m, [s])}>{on ? '✓ ' : '+ '}{s.qty ? `${s.qty} ` : ''}{s.name}</button>;
                    })}
                  </div>
                  <button type="button" className="btn btn-sm btn-primary" style={{ alignSelf: 'flex-start' }} disabled={m.suggest.every((s) => m.addedNames?.includes(s.name))}
                    onClick={() => addSuggested(m, m.suggest.filter((s) => !m.addedNames?.includes(s.name)))}>Add all to the list</button>
                </div>
              )}
              {m.prices && <PriceResults results={m.prices} onAdd={(name) => actions.addGroceries([parseItem(name)], 'Maya')} />}
              {m.searches && (
                <ul className="stack" style={{ '--gap': '6px', listStyle: 'none', margin: 0, padding: 0, width: '100%' }} aria-label="Search each item">
                  {m.searches.map((item) => (
                    <li key={item} className="inline" style={{ gap: 6 }}>
                      <strong className="small" style={{ minWidth: 110 }}>{item}</strong>
                      {storeSearches(item).map(([s, url]) => <a key={s} className="chip chip-sm" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none', color: 'inherit' }} href={url} target="_blank" rel="noreferrer">{s}</a>)}
                    </li>
                  ))}
                </ul>
              )}
              {m.coupons && (
                <div className="inline" style={{ gap: 6 }}>
                  <span className="tiny muted">Clip coupons:</span>
                  {COUPON_PAGES.map(([name, url]) => <a key={name} className="chip chip-sm" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none', color: 'inherit' }} href={url} target="_blank" rel="noreferrer">{name}</a>)}
                </div>
              )}
            </Bubble>
          ))}
          {busy && <span className="small muted">Maya is checking…</span>}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="inline" style={{ gap: 8, padding: '12px 24px 18px', flexWrap: 'nowrap' }}>
          <input className="input" aria-label="Tell Maya" placeholder="e.g. add milk and eggs · any coupons on coffee? · plan 5 dinners" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="btn btn-primary" disabled={!text.trim() || busy}>Send</button>
        </form>
        {live && kroger && <KrogerConnect status={kroger} onChange={setKroger} />}
      </section>
    </div>
  );
}

function PriceResults({ results, onAdd }) {
  return (
    <ul className="stack" style={{ '--gap': '8px', listStyle: 'none', margin: 0, padding: 0, width: '100%' }} aria-label="Prices">
      {results.map((r) => (
        <li key={r.item} className="stack" style={{ '--gap': '6px', padding: 10, borderRadius: 10, border: '1px solid var(--border)' }}>
          <strong className="small">{r.item}</strong>
          {r.error && <span className="tiny" style={{ color: 'var(--danger-ink)' }}>{r.error}</span>}
          {!r.error && !r.products.length && <span className="tiny muted">Not found at this store.</span>}
          {r.products.map((p) => (
            <div key={p.url} className="inline" style={{ gap: 10, flexWrap: 'nowrap' }}>
              {p.image ? <img src={p.image} alt="" loading="lazy" style={{ width: 44, height: 44, objectFit: 'contain', borderRadius: 6, background: '#fff', flex: 'none' }} /> : <span style={{ width: 44, flex: 'none' }} />}
              <span className="stack grow" style={{ '--gap': '1px' }}>
                <a href={p.url} target="_blank" rel="noreferrer" className="small">{p.name}</a>
                <span className="tiny muted">{[p.size, p.aisle].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="stack" style={{ '--gap': '1px', alignItems: 'flex-end', flex: 'none' }}>
                {p.promo ? <><strong className="small" style={{ color: 'var(--accent-ink)' }}>Sale {money(p.promo)}</strong><s className="tiny muted">{money(p.regular)}</s></> : <strong className="small">{money(p.regular)}</strong>}
              </span>
            </div>
          ))}
          {r.products.length > 0 && <button type="button" className="btn btn-sm btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => onAdd(r.item)}>Add {r.item} to the list</button>}
        </li>
      ))}
    </ul>
  );
}

function KrogerConnect({ status, onChange }) {
  const [f, setF] = useState({ clientId: '', clientSecret: '', zip: status.zip || '' });
  const [stores, setStores] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const connect = (e) => { e.preventDefault(); run(async () => { const r = await api.connectKroger(f); setStores(r.stores); onChange(r); }); };
  if (status.connected) {
    return (
      <div className="stack" style={{ '--gap': '8px', padding: '12px 24px 16px', borderTop: '1px solid var(--border-soft)' }}>
        <span className="small">Real prices from <strong>{status.store?.name || 'Kroger'}</strong>{status.store?.address ? ` · ${status.store.address}` : ''}.</span>
        <div className="inline" style={{ gap: 6 }}>
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => run(async () => setStores((await api.findKrogerStores(status.zip)).stores))}>Change store</button>
          <button type="button" className="btn btn-sm btn-ghost btn-text-danger" onClick={async () => onChange(await api.removeKroger())}>Disconnect Kroger</button>
        </div>
        {stores && <StorePicker stores={stores} current={status.store?.id} onPick={(s) => run(async () => { onChange(await api.pickKrogerStore(s)); setStores(null); })} />}
        {err && <span role="alert" className="small" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
      </div>
    );
  }
  return (
    <form onSubmit={connect} className="stack" style={{ '--gap': '8px', padding: '14px 24px 18px', borderTop: '1px solid var(--border-soft)' }}>
      <span className="small"><strong>Real prices and sales:</strong> make a free app on <a href="https://developer.kroger.com/" target="_blank" rel="noreferrer">Kroger’s developer site</a> (choose the Products API), then paste its client ID and secret. It covers Kroger, Ralphs, Fred Meyer, King Soopers, Harris Teeter, Fry’s, Smith’s, QFC and Dillons. Stored encrypted on your server.</span>
      <div className="inline" style={{ gap: 8 }}>
        <input className="input" style={{ flex: '2 1 200px' }} aria-label="Kroger client ID" placeholder="Client ID" value={f.clientId} onChange={(e) => setF({ ...f, clientId: e.target.value })} />
        <input className="input" style={{ flex: '2 1 200px' }} type="password" autoComplete="off" aria-label="Kroger client secret" placeholder="Client secret" value={f.clientSecret} onChange={(e) => setF({ ...f, clientSecret: e.target.value })} />
        <input className="input" style={{ flex: '1 1 100px' }} inputMode="numeric" maxLength={5} aria-label="Your ZIP code" placeholder="ZIP" value={f.zip} onChange={(e) => setF({ ...f, zip: e.target.value.replace(/\D/g, '') })} />
        <button type="submit" className="btn btn-primary" disabled={busy || !f.clientId.trim() || !f.clientSecret.trim() || f.zip.length !== 5}>{busy ? 'Checking…' : 'Connect'}</button>
      </div>
      {stores && <StorePicker stores={stores} onPick={(s) => run(async () => { onChange(await api.pickKrogerStore(s)); setStores(null); })} />}
      {err && <span role="alert" className="small" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
    </form>
  );
}

function StorePicker({ stores, current, onPick }) {
  if (!stores.length) return <span className="small muted">No Kroger-family stores near that ZIP.</span>;
  return (
    <div role="radiogroup" aria-label="Your store" className="stack" style={{ '--gap': '6px' }}>
      {stores.map((s) => (
        <label key={s.id} className="inline small" style={{ gap: 8, cursor: 'pointer' }}>
          <input type="radio" name="kroger-store" checked={current === s.id} onChange={() => onPick(s)} style={{ accentColor: 'var(--accent)' }} />
          <strong>{s.name}</strong><span className="muted">{s.address}</span>
        </label>
      ))}
    </div>
  );
}
