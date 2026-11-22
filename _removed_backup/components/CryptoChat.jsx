// Jules (Crypto Manager): live crypto prices (CoinGecko, no key) and a chat that explains them.
// Jules watches and explains; never buys, sells, sends or withdraws. Sample mode shows clearly-labeled
// sample prices so nothing is ever presented as a real number without the backend.
import { useEffect, useRef, useState } from 'react';
import * as api from '../api/client.js';
import { Icon } from './ui.jsx';
import { Bubble } from './BetLines.jsx';

const NAMES = { btc: 'Bitcoin (BTC)', eth: 'Ethereum (ETH)', sol: 'Solana (SOL)', xrp: 'XRP', ada: 'Cardano (ADA)', doge: 'Dogecoin (DOGE)' };
const SAMPLE = {
  coins: [
    { id: 'bitcoin', name: 'Bitcoin (BTC)', price: 94250, change24h: 1.8, marketCap: 1.86e12 },
    { id: 'ethereum', name: 'Ethereum (ETH)', price: 3280, change24h: -2.4, marketCap: 3.95e11 },
    { id: 'solana', name: 'Solana (SOL)', price: 187.4, change24h: 4.1, marketCap: 8.9e10 },
  ], sample: true,
};
const money = (n) => (n == null ? '—' : n >= 1 ? `$${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : `$${Number(n).toPrecision(3)}`);
const pct = (n) => (n == null ? '' : `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}%`);
const cap = (n) => (n == null ? '' : n >= 1e12 ? `$${(n / 1e12).toFixed(2)}T` : n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : `$${(n / 1e6).toFixed(0)}M`);
const pricesText = (coins) => coins.map((c) => `${c.name}: ${money(c.price)} (${pct(c.change24h)} in 24h, market cap ${cap(c.marketCap)})`).join('\n');

export default function CryptoChat() {
  const live = !api.usingMockData;
  const [watch, setWatch] = useState(null);
  const [err, setErr] = useState('');
  const [add, setAdd] = useState('');
  const [msgs, setMsgs] = useState([{ role: 'assistant', content: 'Hi, I’m Jules. Ask me about prices (“how’s bitcoin and solana doing?”) or your holdings. I only watch and explain: I never trade, send or withdraw, and I’ll never ask for your wallet’s recovery phrase.' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [msgs.length]);

  const loadWatch = async (coins = '') => {
    setErr('');
    if (!live) { setWatch(SAMPLE); return SAMPLE; }
    try { const d = await api.getCryptoPrices(coins); setWatch(d); return d; } catch (e) { setErr(e.message); return null; }
  };
  useEffect(() => { loadWatch(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async (e) => {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setText('');
    const history = msgs.filter((m) => m.role !== 'error').slice(1).map((m) => ({ role: m.role, content: m.content }));
    setMsgs((m) => [...m, { role: 'user', content: q }]);
    setBusy(true);
    try {
      const d = live ? await api.getCryptoPrices(q) : SAMPLE;
      const coins = d?.coins || [];
      if (live) {
        const r = await api.aiChat({ role: 'crypto', context: coins.length ? pricesText(coins) : 'No live prices available.', messages: [...history, { role: 'user', content: q }].slice(-10) });
        setMsgs((m) => [...m, { role: 'assistant', content: r.text, by: r.by, coins }]);
      } else {
        setMsgs((m) => [...m, { role: 'assistant', sample: true, coins,
          content: 'In sample mode these are made-up prices, so I won’t give real figures. Start the backend and I’ll pull live prices from CoinGecko and explain them. I still never trade or move anything.' }]);
      }
    } catch (x) {
      setMsgs((m) => [...m, { role: 'error', content: x.message }]);
    } finally { setBusy(false); }
  };

  const Table = ({ coins }) => (
    <div style={{ overflowX: 'auto', width: '100%' }}>
      <table className="small" style={{ width: '100%', borderCollapse: 'collapse', minWidth: 380 }}>
        <tbody>
          {coins.map((c) => (
            <tr key={c.id} style={{ borderTop: '1px solid var(--border-soft)' }}>
              <td style={{ padding: '8px 12px' }}><strong>{c.name}</strong></td>
              <td style={{ padding: '8px 12px', textAlign: 'right' }}>{money(c.price)}</td>
              <td style={{ padding: '8px 12px', textAlign: 'right', color: (c.change24h ?? 0) >= 0 ? 'var(--accent-ink)' : 'var(--danger-ink)' }}>{pct(c.change24h)}</td>
              <td className="tiny muted" style={{ padding: '8px 12px', textAlign: 'right' }}>{cap(c.marketCap)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="stack" style={{ '--gap': '20px' }}>
      <div className="inline small" style={{ gap: 10, padding: '12px 14px', borderRadius: 10, background: 'var(--bg)', border: '1px solid var(--border)', lineHeight: 1.5, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <Icon name="check" size={16} strokeWidth={3} style={{ flex: '0 0 auto', marginTop: 2 }} />
        <span><strong>Jules watches and explains. Jules never trades, sends or withdraws, and never asks for your recovery phrase.</strong> Crypto is volatile and can lose value quickly. You make every move yourself.</span>
      </div>

      <section aria-labelledby="cw-h" className="card">
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="cw-h" className="h2">Watchlist</h2>
            <span className="small muted">{watch?.sample || !live ? 'Sample prices, not real.' : 'Live from CoinGecko.'}</span>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); if (add.trim()) { loadWatch([...(watch?.coins || []).map((c) => c.id), add.trim()].join(' ')); setAdd(''); } }} className="inline" style={{ gap: 6, flexWrap: 'nowrap' }}>
            <input className="input" style={{ minHeight: 36, width: 130 }} aria-label="Add a coin" placeholder="Add a coin" value={add} onChange={(e) => setAdd(e.target.value)} />
            <button type="submit" className="btn btn-sm" disabled={!add.trim()}>Add</button>
            {live && <button type="button" className="btn btn-sm btn-ghost" aria-label="Refresh" onClick={() => loadWatch((watch?.coins || []).map((c) => c.id).join(' '))}>↻</button>}
          </form>
        </div>
        {err && <div role="alert" className="small" style={{ padding: '10px 24px', color: 'var(--danger-ink)' }}>{err}</div>}
        {watch?.coins?.length ? <Table coins={watch.coins} /> : !err && <div className="empty small muted">Loading prices…</div>}
      </section>

      <section aria-labelledby="cc-h" className="card">
        <div className="card-head"><h2 id="cc-h" className="h2">Ask Jules</h2></div>
        <div className="stack" style={{ padding: '16px 24px', '--gap': '14px', maxHeight: 520, overflowY: 'auto' }} aria-live="polite">
          {msgs.map((m, i) => (
            <Bubble key={i} m={m} who="Jules">
              {m.coins?.length > 0 && <div style={{ width: '100%' }}><Table coins={m.coins} /></div>}
            </Bubble>
          ))}
          {busy && <span className="small muted">Jules is checking prices…</span>}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="inline" style={{ gap: 8, padding: '12px 24px 18px', flexWrap: 'nowrap' }}>
          <input className="input" aria-label="Ask Jules" placeholder="e.g. how are bitcoin and ethereum doing today?" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="btn btn-primary" disabled={!text.trim() || busy}>Ask</button>
        </form>
      </section>
    </div>
  );
}
