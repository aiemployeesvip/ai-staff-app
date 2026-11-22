// Sloane (Shopping Manager): "compare office printers under $400" → live Google Shopping offers (through your
// SerpApi key) with the price, store, rating and a link to each product page, plus Sloane's comparison.
// Sloane never buys: "Add to shopping list" puts it in her task queue for your OK.
import { useEffect, useRef, useState } from 'react';
import * as api from '../api/client.js';
import { useStore } from '../store.jsx';
import { Bubble } from './BetLines.jsx';
import { Cited } from './ResearchChat.jsx';

const STORE_SEARCH = [
  ['Amazon', 'https://www.amazon.com/s?k='], ['Walmart', 'https://www.walmart.com/search?q='], ['Target', 'https://www.target.com/s?searchTerm='],
  ['Best Buy', 'https://www.bestbuy.com/site/searchpage.jsp?st='], ['Costco', 'https://www.costco.com/CatalogSearch?keyword='], ['The Home Depot', 'https://www.homedepot.com/s/'],
  ['Staples', 'https://www.staples.com/search?query='], ['eBay', 'https://www.ebay.com/sch/i.html?_nkw='], ['Alibaba (wholesale)', 'https://www.alibaba.com/trade/search?SearchText='],
];
const storeLinks = (q) => STORE_SEARCH.map(([store, base]) => ({ store, url: base + encodeURIComponent(q) }));
const money = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Best value: the cheapest offer rated 4★ or more (or the cheapest, if none are rated). */
export function bestValue(offers) {
  const rated = offers.filter((o) => (o.rating || 0) >= 4);
  const pool = rated.length ? rated : offers;
  return pool.reduce((b, o) => (b == null || o.price < b.price ? o : b), null);
}

export default function ShoppingChat() {
  const { actions } = useStore();
  const live = !api.usingMockData;
  const [key, setKey] = useState(live ? null : { connected: false });
  const [msgs, setMsgs] = useState([{ role: 'assistant', content: 'Hi, I’m Sloane. Tell me what you need, like “compare office printers under $400” or “cheapest bulk printer paper”. I’ll compare stores and give you the price and a link to each product page. I never buy anything without your OK.' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { if (live) api.getShoppingKeyStatus().then(setKey).catch(() => setKey({ connected: false })); }, [live]);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [msgs.length]);

  const send = async (e) => {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setText('');
    const history = msgs.filter((m) => m.role !== 'error').slice(1).map((m) => ({ role: m.role, content: m.content }));
    setMsgs((m) => [...m, { role: 'user', content: q }]);
    setBusy(true);
    try {
      if (live) {
        const r = await api.compareProducts({ question: q, history });
        setMsgs((m) => [...m, { role: 'assistant', content: r.text, by: r.by, offers: r.offers, links: r.links, query: r.query, max: r.max }]);
      } else {
        await new Promise((r) => setTimeout(r, 400));
        setMsgs((m) => [...m, { role: 'assistant', sample: true, offers: [], links: storeLinks(q), query: q,
          content: 'In sample mode I can’t see real prices, so I won’t make any up. Start the backend and add a SerpApi key, and I’ll compare live prices with links to each product page. Meanwhile, here are searches at each store:' }]);
      }
    } catch (x) {
      setMsgs((m) => [...m, { role: 'error', content: x.message }]);
    } finally { setBusy(false); }
  };

  const addToList = (o, m) => {
    actions.addTasks([{ memberId: 'sloane', title: `Buy (waits for your OK): ${o.title.slice(0, 70)}: ${o.priceText} at ${o.store}`, source: 'you' }]);
    setMsgs((all) => all.map((x) => (x === m ? { ...x, listed: [...(x.listed || []), o.n] } : x)));
  };

  return (
    <div className="stack" style={{ '--gap': '20px' }}>
      <section aria-labelledby="sh-h" className="card">
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="sh-h" className="h2">Compare products</h2>
            <span className="small muted">{live ? (key?.connected ? `Live prices from Google Shopping${key.left != null ? ` · about ${key.left} searches left on your plan` : ''}.` : 'Add a SerpApi key below for live prices.') : 'Sample mode: no live prices.'} Sloane never checks out.</span>
          </div>
        </div>
        <div className="stack" style={{ padding: '16px 24px', '--gap': '14px', maxHeight: 720, overflowY: 'auto' }} aria-live="polite">
          {msgs.map((m, i) => (
            <Bubble key={i} m={m.offers ? { ...m, content: <Cited text={m.content} sources={m.offers} /> } : m} who="Sloane">
              {m.role === 'assistant' && m.query && (
                <div className="stack" style={{ '--gap': '10px', width: '100%' }}>
                  {m.offers?.length > 0 && <Offers m={m} onAdd={(o) => addToList(o, m)} />}
                  <div className="inline" style={{ gap: 6 }}>
                    <span className="tiny muted">Search “{m.query}” at:</span>
                    {(m.links || storeLinks(m.query)).map((l) => <a key={l.store} className="chip chip-sm" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none', color: 'inherit' }} href={l.url} target="_blank" rel="noreferrer">{l.store}</a>)}
                  </div>
                </div>
              )}
            </Bubble>
          ))}
          {busy && <span className="small muted">Sloane is comparing stores…</span>}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="inline" style={{ gap: 8, padding: '12px 24px 18px', flexWrap: 'nowrap' }}>
          <input className="input" aria-label="Tell Sloane what to compare" placeholder="e.g. Compare office printers under $400" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="btn btn-primary" disabled={!text.trim() || busy}>Compare</button>
        </form>
        {live && key && <SerpKey status={key} onChange={setKey} />}
      </section>
    </div>
  );
}

function Offers({ m, onAdd }) {
  const [sort, setSort] = useState('match');
  const best = bestValue(m.offers);
  const rows = sort === 'price' ? [...m.offers].sort((a, b) => a.price - b.price) : m.offers;
  return (
    <div className="stack" style={{ '--gap': '6px' }}>
      <div className="inline between">
        <span className="tiny muted">{m.offers.length} offers{m.max ? ` under ${money(m.max)}` : ''} · prices from Google Shopping, check them on the store’s page before buying</span>
        <div className="inline" style={{ gap: 4 }} role="group" aria-label="Sort offers">
          <button type="button" className="chip chip-sm" aria-pressed={sort === 'match'} onClick={() => setSort('match')}>Best match</button>
          <button type="button" className="chip chip-sm" aria-pressed={sort === 'price'} onClick={() => setSort('price')}>Lowest price</button>
        </div>
      </div>
      <ul aria-label="Offers" className="stack" style={{ '--gap': '8px', listStyle: 'none', margin: 0, padding: 0 }}>
        {rows.map((o) => (
          <li key={o.n} className="inline" style={{ gap: 12, flexWrap: 'nowrap', padding: 10, borderRadius: 10, border: `1px solid ${o === best ? 'var(--accent)' : 'var(--border)'}`, background: o === best ? 'var(--accent-soft)' : 'var(--surface)' }}>
            {o.thumbnail ? <img src={o.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ width: 64, height: 64, objectFit: 'contain', borderRadius: 8, background: '#fff', flex: 'none' }} /> : <span style={{ width: 64, height: 64, flex: 'none' }} />}
            <span className="stack grow" style={{ '--gap': '3px' }}>
              <span className="inline" style={{ gap: 6 }}>
                <strong className="tiny muted">[{o.n}]</strong>
                <a href={o.url} target="_blank" rel="noreferrer" className="small" style={{ fontWeight: 600 }}>{o.title}</a>
                {o === best && <span className="pill tone-accent">Best value</span>}
                {o.condition && <span className="pill tone-warn">{o.condition}</span>}
              </span>
              <span className="tiny muted">{[o.store, o.rating ? `${o.rating}★ (${(o.reviews || 0).toLocaleString('en-US')} reviews)` : 'No rating', o.delivery].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="stack" style={{ '--gap': '4px', alignItems: 'flex-end', flex: 'none' }}>
              <strong style={{ fontSize: 17 }}>{o.priceText}</strong>
              {o.oldPrice > o.price && <s className="tiny muted">{money(o.oldPrice)}</s>}
              <span className="inline" style={{ gap: 4 }}>
                <a className="btn btn-sm" href={o.url} target="_blank" rel="noreferrer">View product</a>
                <button type="button" className="btn btn-sm btn-ghost" disabled={m.listed?.includes(o.n)} onClick={() => onAdd(o)}>{m.listed?.includes(o.n) ? 'On your list' : 'Add to list'}</button>
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SerpKey({ status, onChange }) {
  const [key, setKey] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { onChange(await api.saveShoppingKey(key)); setKey(''); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  if (status.connected) {
    return (
      <div className="inline small muted" style={{ gap: 8, padding: '12px 24px', borderTop: '1px solid var(--border-soft)' }}>
        Live prices are on (SerpApi · Google Shopping).
        <button type="button" className="btn btn-sm btn-ghost btn-text-danger" onClick={async () => onChange(await api.removeShoppingKey())}>Remove key</button>
      </div>
    );
  }
  return (
    <form onSubmit={save} className="stack" style={{ '--gap': '8px', padding: '14px 24px 18px', borderTop: '1px solid var(--border-soft)' }}>
      <span className="small"><strong>Live prices:</strong> make a <a href="https://serpapi.com/" target="_blank" rel="noreferrer">SerpApi</a> account (the free plan includes a number of searches a month), copy your API key and paste it here. It’s stored encrypted on your server.</span>
      <div className="inline" style={{ gap: 8, flexWrap: 'nowrap' }}>
        <input className="input" type="password" autoComplete="off" aria-label="SerpApi key" placeholder="Your SerpApi key" value={key} onChange={(e) => setKey(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={!key.trim() || busy}>{busy ? 'Checking…' : 'Save'}</button>
      </div>
      {err && <span role="alert" className="small" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
    </form>
  );
}
