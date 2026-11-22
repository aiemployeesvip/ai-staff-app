import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import * as api from '../api/client.js';
import { Avatar, Icon, PageHeader, Toggle } from '../components/ui.jsx';

const money = (n) => `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const BRANDS = ['Visa', 'Mastercard', 'American Express', 'Discover'];
const BRAND_TONE = { Visa: '#1A1F71', Mastercard: '#2B2B2B', 'American Express': '#1E6FB8', Discover: '#C2410C' };
const cardLabel = (c) => `${c.brand} •••• ${c.last4}`;

export default function Payments() {
  const { state, actions } = useStore();
  const { paymentMethods: cards, spendRules: rules, charges, team } = state;
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [notice, setNotice] = useState('');
  const flash = (m) => { setNotice(m); setTimeout(() => setNotice(''), 4000); };
  const who = (id) => team.find((t) => t.id === id);
  const spent = (ruleId) => charges.filter((c) => c.rule === ruleId).reduce((n, c) => n + c.amount, 0);
  const usedBy = (cardId) => rules.filter((r) => r.card === cardId).map((r) => r.name);
  const changeRule = (id, changes) => {
    actions.updateSpendRule(id, changes);
    api.saveSpendRules(rules.map((r) => (r.id === id ? { ...r, ...changes } : r))).catch(console.error);
  };

  return (
    <>
      <PageHeader title="Payment methods" sub="The debit and credit cards your AI team can pay with, and what each one may pay for. Your team only spends within the limits you set here.">
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="plus" size={16} strokeWidth={2.5} />Add a card</button>
      </PageHeader>

      <div className="inline small" style={{ gap: 10, padding: '12px 14px', borderRadius: 10, background: 'var(--accent-soft)', color: 'var(--accent-ink)', lineHeight: 1.5, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <Icon name="check" size={16} strokeWidth={3} style={{ flex: '0 0 auto', marginTop: 2 }} />
        <span><strong>Your card numbers are never stored in this app or shown to your AI team.</strong> Cards are kept by the payment processor (or in a site’s own billing), and the app only knows the brand and last 4 digits. The AI never types card numbers into websites.</span>
      </div>

      <div role="status" aria-live="polite" className={notice ? 'pill tone-accent' : 'sr-only'} style={notice ? { alignSelf: 'flex-start', fontSize: 13, padding: '8px 14px' } : undefined}>{notice}</div>

      {/* ---- Cards ---- */}
      <section aria-labelledby="cards-h" className="stack" style={{ '--gap': '14px' }}>
        <h2 id="cards-h" className="h2">Cards on file ({cards.length})</h2>
        {cards.length === 0 && <div className="card empty"><span className="h3">No cards yet</span><span className="small muted">Add a card so your team can pay for ads, job posts and more.</span></div>}
        <div className="grid-auto" style={{ '--min': '280px', gap: 16 }}>
          {cards.map((c) => (
            <article key={c.id} className="card stack" style={{ padding: 18, '--gap': '14px' }}>
              <div className="stack" style={{ '--gap': '18px', padding: 16, borderRadius: 12, color: '#fff', background: `linear-gradient(135deg, ${BRAND_TONE[c.brand] || '#333'}, #111)` }}>
                <div className="inline between"><strong>{c.brand}</strong><span className="tiny" style={{ opacity: 0.85, textTransform: 'uppercase', letterSpacing: 1 }}>{c.kind}</span></div>
                <span style={{ font: '600 20px var(--display)', letterSpacing: 3 }}>•••• {c.last4}</span>
                <div className="inline between tiny" style={{ opacity: 0.9 }}><span>{c.name}</span><span>Exp {c.exp}</span></div>
              </div>
              <div className="inline" style={{ gap: 6 }}>
                {c.isDefault && <span className="pill tone-accent">Default</span>}
                <span className="tiny muted">{usedBy(c.id).length ? `Pays for: ${usedBy(c.id).join(', ')}` : 'Not used for anything yet'}</span>
              </div>
              <div className="inline" style={{ gap: 8 }}>
                {!c.isDefault && <button type="button" className="btn btn-sm" onClick={() => { actions.setDefaultCard(c.id); flash(`${cardLabel(c)} is now your default card.`); }}>Make default</button>}
                <button type="button" className="btn btn-sm btn-ghost btn-text-danger" onClick={() => setRemoving(c)}>Remove</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ---- What each card pays for ---- */}
      <section aria-labelledby="rules-h" className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="rules-h" className="h2">What your team can pay for</h2>
            <span className="small muted">Pick a card for each kind of spending and a monthly limit. “Not allowed” means your team can’t spend on it at all.</span>
          </div>
        </div>
        {rules.map((r) => {
          const s = spent(r.id);
          const pct = r.monthlyLimit ? Math.min(100, (s / r.monthlyLimit) * 100) : 0;
          const person = who(r.who);
          return (
            <div key={r.id} className="card-row" style={{ alignItems: 'flex-start', gap: 18 }}>
              <div className="inline" style={{ gap: 10, flex: '1 1 230px', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                {person ? <Avatar person={person} size={32} /> : <span aria-hidden="true" className="avatar tone-gray" style={{ width: 32, height: 32, fontSize: 13 }}>…</span>}
                <div className="stack" style={{ '--gap': '2px' }}>
                  <span className="h3">{r.name}</span>
                  <span className="tiny muted">{person ? `${person.name} · ` : ''}{r.covers}</span>
                  {r.note && <span className="tiny ink2" style={{ lineHeight: 1.45, marginTop: 4 }}>{r.note}</span>}
                </div>
              </div>
              <label className="field" style={{ flex: '1 1 190px' }}>
                <span className="tiny muted">Pay with</span>
                <select className="select" style={{ minHeight: 36 }} value={r.card || ''} onChange={(e) => changeRule(r.id, { card: e.target.value || null })}>
                  <option value="">Not allowed</option>
                  {cards.map((c) => <option key={c.id} value={c.id}>{cardLabel(c)}{c.isDefault ? ' (default)' : ''}</option>)}
                </select>
              </label>
              <label className="field" style={{ flex: '0 1 140px' }}>
                <span className="tiny muted">Monthly limit</span>
                <span className="inline" style={{ gap: 6, flexWrap: 'nowrap' }}>$<input type="number" min={0} step={10} className="input" style={{ minHeight: 36 }} value={r.monthlyLimit} disabled={!r.card}
                  onChange={(e) => changeRule(r.id, { monthlyLimit: Math.max(0, Number(e.target.value) || 0) })} /></span>
              </label>
              <div className="stack" style={{ flex: '1 1 170px', '--gap': '6px' }}>
                <span className="tiny muted">This month: {money(s)}{r.monthlyLimit ? ` of ${money(r.monthlyLimit)}` : ''}</span>
                {r.card && r.monthlyLimit > 0 && <div className="progress"><div style={{ width: `${pct}%`, background: pct >= 90 ? 'var(--danger)' : undefined }} /></div>}
                <span className="inline tiny" style={{ gap: 2 }}>
                  <Toggle checked={r.askEach} onChange={(v) => changeRule(r.id, { askEach: v })} label={`${r.name}: ask me before every charge`} />Ask me before every charge
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* ---- Recent charges ---- */}
      <section aria-labelledby="ch-h" className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head"><h2 id="ch-h" className="h2">Recent charges</h2><span className="small muted">Everything your team paid for, and with which card</span></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>What</th><th>Who</th><th>Card</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
            <tbody>
              {charges.map((c) => {
                const card = cards.find((x) => x.id === c.card);
                return (
                  <tr key={c.id}>
                    <td className="small muted">{c.date}</td>
                    <td className="small">{c.what}</td>
                    <td className="small">{who(c.who)?.name || '—'}</td>
                    <td className="small muted">{card ? cardLabel(card) : 'Removed card'}</td>
                    <td className="small" style={{ textAlign: 'right', fontWeight: 600 }}>{money(c.amount)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {adding && <AddCard onClose={() => setAdding(false)} onAdded={(c) => { setAdding(false); flash(`${cardLabel(c)} added.`); }} firstCard={cards.length === 0} />}

      {removing && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setRemoving(null); }}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="rm-h" className="modal stack" style={{ '--gap': '14px', maxWidth: 440 }}>
            <h2 id="rm-h" style={{ font: '600 20px var(--display)' }}>Remove {cardLabel(removing)}?</h2>
            <p className="small ink2" style={{ lineHeight: 1.5 }}>
              {usedBy(removing.id).length
                ? `It pays for ${usedBy(removing.id).join(', ')}. Those will be set to “Not allowed” until you pick another card.`
                : 'Nothing is using this card.'}
            </p>
            <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn" autoFocus onClick={() => setRemoving(null)}>Cancel</button>
              <button type="button" className="btn btn-danger" onClick={() => { actions.removeCard(removing.id); flash(`${cardLabel(removing)} removed.`); setRemoving(null); }}>Remove card</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Sample mode: describe a card without its number. Live: this becomes the payment processor's secure card form.
function AddCard({ onClose, onAdded, firstCard }) {
  const { actions } = useStore();
  const [f, setF] = useState({ name: '', kind: 'credit', brand: 'Visa', last4: '', exp: '', isDefault: firstCard });
  const [error, setError] = useState('');
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.querySelector('input')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(f.last4)) return setError('Enter just the last 4 digits.');
    const m = f.exp.match(/^(\d{1,2})\s*\/\s*(\d{2})$/);
    if (!m || +m[1] < 1 || +m[1] > 12) return setError('Enter the expiry as MM/YY.');
    const exp = `${m[1].padStart(2, '0')}/${m[2]}`;
    const [mm, yy] = exp.split('/').map(Number);
    const now = new Date();
    if (2000 + yy < now.getFullYear() || (2000 + yy === now.getFullYear() && mm < now.getMonth() + 1)) return setError('That card has expired.');
    onAdded(actions.addSampleCard({ ...f, exp, name: f.name.trim() || `${f.brand} ${f.kind}` }));
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="add-h" className="modal stack" style={{ '--gap': '14px', maxWidth: 480 }}>
        <div className="inline between" style={{ flexWrap: 'nowrap' }}>
          <h2 id="add-h" style={{ font: '600 20px var(--display)' }}>Add a card</h2>
          <button type="button" className="btn btn-sm btn-ghost" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </div>
        {!api.usingMockData ? (
          <>
            <p className="small ink2" style={{ lineHeight: 1.55 }}>
              Real cards are added through the payment processor’s secure card form, so the card number never touches this app.
              Connecting a payment processor (Stripe) to the server is the next step. It isn’t set up yet.
            </p>
            <div className="inline" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={onClose}>OK</button></div>
          </>
        ) : (
          <form onSubmit={save} noValidate className="stack" style={{ '--gap': '12px' }}>
            <div className="small" style={{ background: 'var(--warn-soft)', color: 'var(--warn-ink)', borderRadius: 10, padding: '10px 12px', lineHeight: 1.5 }}>
              <strong>Sample mode:</strong> don’t enter a real card number. Enter only the last 4 digits; this just shows how cards work in the app.
            </div>
            <label className="field"><span className="field-label">Name for this card</span><input className="input" placeholder="e.g. Business Visa" value={f.name} onChange={set('name')} /></label>
            <div className="row" style={{ gap: 12 }}>
              <label className="field" style={{ flex: '1 1 140px' }}><span className="field-label">Type</span>
                <select className="select" value={f.kind} onChange={set('kind')}><option value="credit">Credit card</option><option value="debit">Debit card</option></select>
              </label>
              <label className="field" style={{ flex: '1 1 160px' }}><span className="field-label">Brand</span>
                <select className="select" value={f.brand} onChange={set('brand')}>{BRANDS.map((b) => <option key={b}>{b}</option>)}</select>
              </label>
            </div>
            <div className="row" style={{ gap: 12 }}>
              <label className="field" style={{ flex: '1 1 140px' }}><span className="field-label">Last 4 digits</span>
                <input className="input" inputMode="numeric" maxLength={4} placeholder="4242" value={f.last4} onChange={(e) => setF({ ...f, last4: e.target.value.replace(/\D/g, '').slice(0, 4) })} />
              </label>
              <label className="field" style={{ flex: '1 1 140px' }}><span className="field-label">Expires</span>
                <input className="input" placeholder="MM/YY" maxLength={5} value={f.exp} onChange={set('exp')} />
              </label>
            </div>
            <label className="inline small" style={{ gap: 10 }}>
              <input type="checkbox" checked={f.isDefault} onChange={(e) => setF({ ...f, isDefault: e.target.checked })} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />
              Make this my default card
            </label>
            {error && <span role="alert" className="small" style={{ color: 'var(--danger-ink)' }}>{error}</span>}
            <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary">Add card</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
