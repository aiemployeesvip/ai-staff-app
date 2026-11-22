// Maya's Grocery list tab: one list for the business, sorted by aisle. Add several items at once
// ("milk, 2 lbs chicken, a dozen eggs"), cross things off, and check real prices at your Kroger store.
import { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import * as api from '../api/client.js';
import { AISLES, splitItems, storeSearches } from '../data/groceries.js';
import { Icon } from './ui.jsx';

const money = (n) => `$${Number(n).toFixed(2)}`;
export const listText = (list) => {
  const open = list.filter((i) => !i.done);
  return AISLES.filter((a) => open.some((i) => i.aisle === a))
    .map((a) => `${a}\n${open.filter((i) => i.aisle === a).map((i) => `  ☐ ${i.qty ? `${i.qty} ` : ''}${i.name}${i.note ? ` (${i.note})` : ''}`).join('\n')}`).join('\n\n');
};

/** Put each item's best Kroger match on the list. Returns how many are on sale. */
export async function checkPrices(list, actions) {
  const open = list.filter((i) => !i.done);
  const r = await api.groceryPrices(open.map((i) => i.name));
  let sale = 0;
  for (const res of r.results) {
    const best = res.products[0];
    const item = open.find((i) => i.name === res.item);
    if (!item || !best) continue;
    if (best.promo) sale++;
    actions.updateGrocery(item.id, { price: { regular: best.regular, promo: best.promo, store: r.store?.name || 'Kroger', product: `${best.name}${best.size ? `, ${best.size}` : ''}`, url: best.url } });
  }
  return { sale, checked: r.results.length, store: r.store };
}

function Row({ i, actions, open, setOpen }) {
  return (
    <li className="stack" style={{ '--gap': '6px', padding: '10px 0', borderTop: '1px solid var(--border-soft)' }}>
      <div className="inline" style={{ gap: 10, flexWrap: 'nowrap' }}>
        <input type="checkbox" checked={i.done} onChange={() => actions.updateGrocery(i.id, { done: !i.done })} aria-label={`${i.done ? 'Uncheck' : 'Check off'} ${i.name}`} style={{ width: 20, height: 20, accentColor: 'var(--accent)', flex: 'none' }} />
        <span className="stack grow" style={{ '--gap': '2px' }}>
          <span className="small" style={{ textDecoration: i.done ? 'line-through' : 'none', color: i.done ? 'var(--muted)' : undefined }}>
            <strong>{i.name}</strong>{i.qty && <span className="muted"> · {i.qty}</span>}
          </span>
          {i.price?.regular && !i.done && (
            <span className="tiny">
              {i.price.promo
                ? <><strong style={{ color: 'var(--accent-ink)' }}>Sale {money(i.price.promo)}</strong> <s className="muted">{money(i.price.regular)}</s></>
                : <strong>{money(i.price.regular)}</strong>}
              <span className="muted"> at {i.price.store} · </span>
              {i.price.url ? <a href={i.price.url} target="_blank" rel="noreferrer">{i.price.product}</a> : i.price.product}
            </span>
          )}
          {i.note && <span className="tiny muted">{i.note}</span>}
        </span>
        <select className="select" style={{ width: 150, minHeight: 34, fontSize: 13, flex: 'none' }} aria-label={`Aisle for ${i.name}`} value={i.aisle} onChange={(e) => actions.updateGrocery(i.id, { aisle: e.target.value })}>
          {AISLES.map((a) => <option key={a}>{a}</option>)}
        </select>
        <button type="button" className="btn btn-sm btn-ghost" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? null : i.id)}>Find</button>
        <button type="button" className="btn btn-sm btn-ghost" aria-label={`Remove ${i.name}`} onClick={() => actions.removeGroceries((x) => x.id === i.id)}><Icon name="close" size={14} /></button>
      </div>
      {open === i.id && (
        <div className="inline" style={{ gap: 6, paddingLeft: 30 }}>
          <input className="input" style={{ minHeight: 32, fontSize: 13, flex: '1 1 160px' }} aria-label={`Quantity for ${i.name}`} placeholder="Quantity" defaultValue={i.qty} onBlur={(e) => actions.updateGrocery(i.id, { qty: e.target.value.slice(0, 40) })} />
          <input className="input" style={{ minHeight: 32, fontSize: 13, flex: '2 1 220px' }} aria-label={`Note for ${i.name}`} placeholder="Note (brand, coupon…)" defaultValue={i.note} onBlur={(e) => actions.updateGrocery(i.id, { note: e.target.value.slice(0, 200) })} />
          {storeSearches(i.name).map(([s, url]) => <a key={s} className="chip chip-sm" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none', color: 'inherit' }} href={url} target="_blank" rel="noreferrer">{s}</a>)}
        </div>
      )}
    </li>
  );
}

export default function GroceryList() {
  const { state, actions } = useStore();
  const list = state.groceryList;
  const live = !api.usingMockData;
  const [text, setText] = useState('');
  const [kroger, setKroger] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(null);     // item id whose store links are showing
  useEffect(() => { if (live) api.getKroger().then(setKroger).catch(() => setKroger({ connected: false })); }, [live]);
  const flash = (m) => { setNote(m); setTimeout(() => setNote(''), 6000); };

  const add = (e) => {
    e.preventDefault();
    const items = splitItems(text);
    if (!items.length) return;
    const added = actions.addGroceries(items, 'You');
    setText('');
    flash(added.length ? `Added ${added.map((i) => i.name).join(', ')}.` : 'Already on the list.');
  };
  const prices = async () => {
    setBusy(true);
    try { const r = await checkPrices(list, actions); flash(`Checked ${r.checked} items at ${r.store?.name || 'Kroger'}: ${r.sale} on sale.`); } catch (x) { flash(x.message); } finally { setBusy(false); }
  };
  const copy = async () => { const t = listText(list); try { await navigator.clipboard.writeText(t); flash('List copied.'); } catch { window.prompt('Copy the list:', t); } };
  const print = () => {
    const w = window.open('', '_blank', 'width=600,height=800');
    if (!w) return;
    w.document.title = 'Grocery list';
    const pre = w.document.createElement('pre');
    pre.style.cssText = 'font: 15px/1.6 system-ui, sans-serif; white-space: pre-wrap; padding: 24px';
    pre.textContent = `Grocery list\n\n${listText(list)}`;
    w.document.body.append(pre);
    w.print();
  };

  const todo = list.filter((i) => !i.done);
  const done = list.filter((i) => i.done);
  const priced = todo.filter((i) => i.price?.regular);
  const total = priced.reduce((n, i) => n + (i.price.promo || i.price.regular), 0);
  const saved = priced.reduce((n, i) => n + (i.price.promo ? i.price.regular - i.price.promo : 0), 0);

  return (
    <section aria-labelledby="gl-h" className="card">
      <div className="card-head">
        <div className="stack" style={{ '--gap': '2px' }}>
          <h2 id="gl-h" className="h2">Grocery list</h2>
          <span className="small muted">
            {todo.length} to get{done.length ? ` · ${done.length} crossed off` : ''}
            {priced.length ? ` · about ${money(total)} for ${priced.length} priced items${saved > 0 ? `, saving ${money(saved)} on sales` : ''}` : ''}
          </span>
        </div>
        <div className="inline" style={{ gap: 6 }}>
          {live && kroger?.connected && <button type="button" className="btn btn-sm btn-primary" disabled={busy || !todo.length} onClick={prices}>{busy ? 'Checking prices…' : `Check prices at ${kroger.store?.name || 'Kroger'}`}</button>}
          <button type="button" className="btn btn-sm" onClick={copy} disabled={!todo.length}>Copy</button>
          <button type="button" className="btn btn-sm" onClick={print} disabled={!todo.length}>Print</button>
          {done.length > 0 && <button type="button" className="btn btn-sm btn-ghost" onClick={() => actions.removeGroceries((x) => x.done)}>Clear crossed off</button>}
        </div>
      </div>
      {state.groceryError && <div role="alert" className="small" style={{ padding: '10px 24px', color: 'var(--danger-ink)' }}>{state.groceryError}</div>}
      <form onSubmit={add} className="inline" style={{ gap: 8, padding: '14px 24px', flexWrap: 'nowrap', borderBottom: '1px solid var(--border-soft)' }}>
        <input className="input" aria-label="Add items to the grocery list" placeholder="Add items: milk, 2 lbs chicken, a dozen eggs…" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={!text.trim()}>Add</button>
      </form>
      {note && <div role="status" className="small" style={{ padding: '10px 24px 0', color: 'var(--accent-ink)' }}>{note}</div>}
      <div style={{ padding: '6px 24px 18px' }}>
        {!list.length && <div className="empty small muted">The list is empty. Add items above, or ask Maya to plan meals on the Groceries tab.</div>}
        {AISLES.filter((a) => todo.some((i) => i.aisle === a)).map((a) => (
          <div key={a} style={{ marginTop: 12 }}>
            <span className="label-caps">{a}</span>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} aria-label={a}>{todo.filter((i) => i.aisle === a).map((i) => <Row key={i.id} i={i} actions={actions} open={open} setOpen={setOpen} />)}</ul>
          </div>
        ))}
        {done.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <span className="label-caps">Crossed off</span>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} aria-label="Crossed off">{done.map((i) => <Row key={i.id} i={i} actions={actions} open={open} setOpen={setOpen} />)}</ul>
          </div>
        )}
        {live && kroger && !kroger.connected && <p className="tiny muted" style={{ marginTop: 16 }}>Connect Kroger on the Groceries tab to see real prices and sales for this list.</p>}
      </div>
    </section>
  );
}
