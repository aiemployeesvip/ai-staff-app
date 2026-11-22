// Blake (Betting Manager): a chat that pulls current bet lines and compares them across sportsbooks.
// Lines come from The Odds API (your key, on the server). Blake never places a bet, deposits or withdraws.
// In sample mode the lines are made up and clearly labeled.
import { useEffect, useRef, useState } from 'react';
import * as api from '../api/client.js';
import { Icon } from './ui.jsx';

export const SPORTS = [
  { id: 'nfl', label: 'NFL', words: ['nfl', 'football'] },
  { id: 'ncaaf', label: 'College football', words: ['college football', 'ncaaf', 'cfb'] },
  { id: 'nba', label: 'NBA', words: ['nba', 'basketball'] },
  { id: 'ncaab', label: 'College basketball', words: ['college basketball', 'ncaab', 'march madness'] },
  { id: 'wnba', label: 'WNBA', words: ['wnba'] },
  { id: 'mlb', label: 'MLB', words: ['mlb', 'baseball'] },
  { id: 'nhl', label: 'NHL', words: ['nhl', 'hockey'] },
  { id: 'mma', label: 'UFC / MMA', words: ['ufc', 'mma', 'fight'] },
  { id: 'epl', label: 'Premier League', words: ['premier league', 'epl', 'soccer'] },
  { id: 'mls', label: 'MLS', words: ['mls'] },
];

/** Which sport a message is about (longest keyword wins, so "college football" beats "football"). */
export function sportOf(text) {
  const t = ` ${String(text).toLowerCase()} `;
  let best = null, len = 0;
  for (const s of SPORTS) for (const w of s.words) if (t.includes(w) && w.length > len) { best = s.id; len = w.length; }
  return best;
}

export const fmtOdds = (n) => (n == null ? '—' : n > 0 ? `+${n}` : `−${Math.abs(n)}`);
const fmtPoint = (p) => (p == null ? '' : p > 0 ? `+${p}` : p < 0 ? `−${Math.abs(p)}` : 'PK');
const fmtStart = (iso) => new Date(iso).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' });

/** Best price for the bettor on each side, and which book has it. */
export function bestLines(game) {
  const pick = (get, better) => game.books.reduce((b, k) => { const v = get(k); return v != null && (b == null || better(v, b.v)) ? { v, book: k.name } : b; }, null);
  const hi = (a, b) => a > b;
  const sp = (a, b) => a.point > b.point || (a.point === b.point && a.price > b.price);
  return {
    mlAway: pick((k) => k.moneyline?.away ?? null, hi), mlHome: pick((k) => k.moneyline?.home ?? null, hi),
    spAway: pick((k) => k.spread?.away || null, sp), spHome: pick((k) => k.spread?.home || null, sp),
    over: pick((k) => k.total?.over || null, (a, b) => a.point < b.point || (a.point === b.point && a.price > b.price)),
    under: pick((k) => k.total?.under || null, (a, b) => a.point > b.point || (a.point === b.point && a.price > b.price)),
  };
}

// ---- Sample lines (made up) ----
const BOOKS = ['FanDuel', 'DraftKings', 'BetMGM', 'Caesars'];
const SAMPLE_GAMES = {
  nfl: [['Kansas City Chiefs', 'Buffalo Bills', -2.5, 47.5, -135], ['Dallas Cowboys', 'Philadelphia Eagles', 3.5, 44.5, 150], ['Detroit Lions', 'Green Bay Packers', -1.5, 49.5, -120]],
  nba: [['Boston Celtics', 'New York Knicks', -4.5, 221.5, -180], ['Los Angeles Lakers', 'Denver Nuggets', 5.5, 229.5, 185], ['Golden State Warriors', 'Phoenix Suns', -2, 226, -130]],
  nhl: [['Edmonton Oilers', 'Toronto Maple Leafs', -1.5, 6.5, -140], ['New York Rangers', 'Florida Panthers', 1.5, 5.5, 120]],
};
function sampleOdds(sport) {
  const rows = SAMPLE_GAMES[sport] || [];
  const start = new Date(); start.setHours(19, 0, 0, 0);
  return {
    sport, label: SPORTS.find((s) => s.id === sport)?.label, sample: true, remaining: null,
    games: rows.map(([away, home, spread, total, ml], i) => ({
      id: `${sport}${i}`, away, home, start: new Date(start.getTime() + i * 3 * 3600_000).toISOString(),
      books: BOOKS.map((name, b) => {
        const wig = [0, 5, -5, 10][b];
        const mlHome = ml + (ml < 0 ? -wig : wig), mlAway = ml < 0 ? Math.abs(ml) - 20 + wig : -(ml + 20) - wig;
        const sh = b === 1 ? spread + 0.5 : spread;
        return { name, moneyline: { home: mlHome, away: mlAway }, spread: { home: { point: sh, price: -110 + (b === 2 ? 5 : 0) }, away: { point: -sh, price: -110 - (b === 2 ? 5 : 0) } },
          total: { over: { point: total + (b === 3 ? 0.5 : 0), price: -110 }, under: { point: total + (b === 3 ? 0.5 : 0), price: -110 } } };
      }),
    })),
  };
}

/** The lines as plain text for the AI (it may only quote these). */
function linesText(odds) {
  return (odds?.games || []).slice(0, 12).map((g) => [
    `${g.away} at ${g.home}, ${fmtStart(g.start)}`,
    ...g.books.map((b) => `  ${b.name}: ML ${g.away} ${fmtOdds(b.moneyline?.away)} / ${g.home} ${fmtOdds(b.moneyline?.home)}; spread ${g.home} ${fmtPoint(b.spread?.home?.point)} (${fmtOdds(b.spread?.home?.price)}); total ${b.total?.over?.point ?? '—'} (o ${fmtOdds(b.total?.over?.price)} / u ${fmtOdds(b.total?.under?.price)})`),
  ].join('\n')).join('\n');
}

const matching = (odds, text) => {
  const t = String(text).toLowerCase();
  const hit = (odds?.games || []).filter((g) => [g.home, g.away].some((team) => team.toLowerCase().split(' ').some((w) => w.length > 3 && t.includes(w))));
  return hit.length ? hit : odds?.games || [];
};

function sampleReply(text, odds) {
  if (!odds?.games.length) return `I don’t have ${odds?.label || 'those'} lines in sample mode. Try NFL, NBA or NHL.`;
  const games = matching(odds, text).slice(0, 3);
  return [
    `Here’s the best price on each side right now (sample lines, not real odds):`,
    ...games.map((g) => {
      const b = bestLines(g);
      return `• ${g.away} at ${g.home}: ${g.away} ${fmtOdds(b.mlAway?.v)} (${b.mlAway?.book}), ${g.home} ${fmtOdds(b.mlHome?.v)} (${b.mlHome?.book}). Spread ${g.home} ${fmtPoint(b.spHome?.v.point)} best at ${b.spHome?.book}. Total ${b.over?.v.point}: over best at ${b.over?.book}.`;
    }),
    'Want me to add one to your bet tracker? You place the bet yourself.',
  ].join('\n');
}

export default function BetLines() {
  const live = !api.usingMockData;
  const [sport, setSport] = useState('nfl');
  const [odds, setOdds] = useState(null);
  const [oddsErr, setOddsErr] = useState('');
  const [keyStatus, setKeyStatus] = useState(live ? null : { connected: false });
  const [msgs, setMsgs] = useState([{ role: 'assistant', content: 'Hi, I’m Blake. Ask me for lines, like “NFL lines tonight” or “what’s the best price on the Lakers?”. I compare your sportsbooks and track your bets. I never place a bet: you do.' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [budget, setBudget] = useState(() => { try { return localStorage.getItem('blake-budget') || ''; } catch { return ''; } });
  const end = useRef(null);

  const loadOdds = async (s) => {
    setOddsErr('');
    if (!live || !keyStatus?.connected) { const o = sampleOdds(s); setOdds(o); return o; }
    try { const o = await api.getOdds(s); setOdds(o); return o; } catch (e) { setOddsErr(e.message); setOdds(null); return null; }
  };
  useEffect(() => { if (live) api.getOddsKeyStatus().then(setKeyStatus).catch(() => setKeyStatus({ connected: false })); }, [live]);
  useEffect(() => { if (keyStatus) loadOdds(sport); }, [sport, keyStatus?.connected]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [msgs.length]);
  const saveBudget = (v) => { setBudget(v); try { localStorage.setItem('blake-budget', v); } catch { /* fine */ } };

  const send = async (e) => {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setText('');
    const s = sportOf(q) || sport;
    if (s !== sport) setSport(s);
    const history = [...msgs, { role: 'user', content: q }];
    setMsgs(history);
    setBusy(true);
    const o = s === odds?.sport ? odds : await loadOdds(s);
    const games = o ? matching(o, q).slice(0, 3) : [];
    try {
      if (live) {
        const budgetLine = budget ? `\nThe owner’s weekly betting budget: $${budget}.` : '';
        const ctx = (o && !o.sample ? linesText(o) : `No live lines (${keyStatus?.connected ? oddsErr || 'none returned' : 'the owner hasn’t added an Odds API key'}).`) + budgetLine;
        const r = await api.aiChat({ role: 'betting', context: ctx, messages: history.filter((m) => m.role !== 'error').slice(-12).map(({ role, content }) => ({ role, content })) });
        setMsgs((m) => [...m, { role: 'assistant', content: r.text, by: r.by, games: o && !o.sample ? games : [] }]);
      } else {
        await new Promise((r) => setTimeout(r, 400));
        setMsgs((m) => [...m, { role: 'assistant', content: sampleReply(q, o), games, sample: true }]);
      }
    } catch (err) {
      setMsgs((m) => [...m, { role: 'error', content: err.message }]);
    } finally { setBusy(false); }
  };

  return (
    <div className="stack" style={{ '--gap': '20px' }}>
      <div className="inline small" style={{ gap: 10, padding: '12px 14px', borderRadius: 10, background: 'var(--bg)', border: '1px solid var(--border)', lineHeight: 1.5, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <Icon name="check" size={16} strokeWidth={3} style={{ flex: '0 0 auto', marginTop: 2 }} />
        <span><strong>Blake reads lines and tracks bets. Blake never places a bet, deposits or withdraws.</strong> 21+ and only where sports betting is legal for you. If betting stops being fun, call or text 1-800-GAMBLER.</span>
      </div>

      <section aria-labelledby="bl-h" className="card">
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="bl-h" className="h2">Bet lines</h2>
            <span className="small muted">{odds?.sample || !live ? 'Sample lines, not real odds.' : keyStatus?.connected ? `Live from The Odds API${odds?.remaining != null ? ` · ${odds.remaining} requests left this month` : ''}` : 'Add your Odds API key below for live lines.'}</span>
          </div>
          <label className="inline small" style={{ gap: 8 }}>
            Weekly budget $
            <input className="input" style={{ width: 100, minHeight: 36 }} type="number" min="0" step="5" value={budget} onChange={(e) => saveBudget(e.target.value)} aria-label="Weekly betting budget in dollars" />
          </label>
        </div>
        <div role="group" aria-label="Sport" className="inline" style={{ gap: 6, padding: '12px 24px', borderBottom: '1px solid var(--border-soft)' }}>
          {SPORTS.map((s) => <button key={s.id} type="button" className="chip chip-sm" aria-pressed={sport === s.id} onClick={() => setSport(s.id)}>{s.label}</button>)}
        </div>
        {oddsErr && <div role="alert" className="small" style={{ padding: '12px 24px', color: 'var(--danger-ink)' }}>{oddsErr}</div>}
        <LinesTable odds={odds} />
        {live && keyStatus && <OddsKey status={keyStatus} onChange={setKeyStatus} />}
      </section>

      <section aria-labelledby="bc-h" className="card">
        <div className="card-head"><h2 id="bc-h" className="h2">Ask Blake</h2></div>
        <div className="stack" style={{ padding: '16px 24px', '--gap': '12px', maxHeight: 520, overflowY: 'auto' }} aria-live="polite">
          {msgs.map((m, i) => <Bubble key={i} m={m} who="Blake" />)}
          {busy && <span className="small muted">Blake is checking the lines…</span>}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="inline" style={{ gap: 8, padding: '12px 24px 18px', flexWrap: 'nowrap' }}>
          <input className="input" aria-label="Ask Blake" placeholder="e.g. NBA lines tonight, or best price on the Chiefs" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="btn btn-primary" disabled={!text.trim() || busy}>Ask</button>
        </form>
      </section>
    </div>
  );
}

export function Bubble({ m, who, children }) {
  const mine = m.role === 'user';
  return (
    <div className="stack" style={{ '--gap': '6px', alignItems: mine ? 'flex-end' : 'flex-start' }}>
      <div className="small" style={{ maxWidth: '85%', whiteSpace: 'pre-wrap', lineHeight: 1.55, padding: '10px 14px', borderRadius: 14,
        background: mine ? 'var(--ink)' : m.role === 'error' ? 'var(--danger-soft)' : 'var(--bg)', color: mine ? '#fff' : m.role === 'error' ? 'var(--danger-ink)' : 'var(--ink)' }}>
        {m.content}
      </div>
      {children}
      {m.games?.length > 0 && <div style={{ width: '100%' }}><LinesTable odds={{ games: m.games }} compact /></div>}
      {!mine && m.role !== 'error' && (m.by || m.sample) && <span className="tiny muted">{who}{m.by ? ` · answered with ${m.by}` : ' · sample mode'}</span>}
    </div>
  );
}

function LinesTable({ odds, compact }) {
  const [open, setOpen] = useState(null);
  if (!odds) return null;
  if (!odds.games?.length) return <div className="empty small muted">No {odds.label || ''} games with lines right now.</div>;
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="small" style={{ width: '100%', borderCollapse: 'collapse', minWidth: 620 }}>
        <thead>
          <tr className="tiny muted" style={{ textAlign: 'left' }}>
            <th style={{ padding: '8px 24px' }}>Game</th><th>Moneyline (best)</th><th>Spread (best)</th><th>Total (best)</th>{!compact && <th />}
          </tr>
        </thead>
        <tbody>
          {odds.games.map((g) => {
            const b = bestLines(g);
            return [
              <tr key={g.id} style={{ borderTop: '1px solid var(--border-soft)' }}>
                <td style={{ padding: '10px 24px' }}><strong>{g.away}</strong> at <strong>{g.home}</strong><div className="tiny muted">{fmtStart(g.start)} · {g.books.length} books</div></td>
                <td>{fmtOdds(b.mlAway?.v)} / {fmtOdds(b.mlHome?.v)}<div className="tiny muted">{b.mlAway?.book} / {b.mlHome?.book}</div></td>
                <td>{g.home.split(' ').pop()} {fmtPoint(b.spHome?.v.point)} ({fmtOdds(b.spHome?.v.price)})<div className="tiny muted">{b.spHome?.book}</div></td>
                <td>o{b.over?.v.point} ({fmtOdds(b.over?.v.price)}) · u{b.under?.v.point} ({fmtOdds(b.under?.v.price)})<div className="tiny muted">{b.over?.book} / {b.under?.book}</div></td>
                {!compact && <td style={{ paddingRight: 24 }}><button type="button" className="btn btn-sm btn-ghost" aria-expanded={open === g.id} onClick={() => setOpen(open === g.id ? null : g.id)}>{open === g.id ? 'Hide books' : 'Every book'}</button></td>}
              </tr>,
              open === g.id && (
                <tr key={`${g.id}-books`}><td colSpan={5} style={{ padding: '0 24px 12px' }}>
                  <table className="tiny" style={{ width: '100%', borderCollapse: 'collapse', background: 'var(--bg)', borderRadius: 8 }}>
                    <tbody>{g.books.map((k) => (
                      <tr key={k.name}><td style={{ padding: '6px 10px', fontWeight: 600 }}>{k.name}</td>
                        <td>{g.away.split(' ').pop()} {fmtOdds(k.moneyline?.away)} / {g.home.split(' ').pop()} {fmtOdds(k.moneyline?.home)}</td>
                        <td>{fmtPoint(k.spread?.home?.point)} ({fmtOdds(k.spread?.home?.price)})</td>
                        <td>{k.total?.over?.point ?? '—'} (o {fmtOdds(k.total?.over?.price)} / u {fmtOdds(k.total?.under?.price)})</td></tr>
                    ))}</tbody>
                  </table>
                </td></tr>
              ),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

function OddsKey({ status, onChange }) {
  const [key, setKey] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { onChange(await api.saveOddsKey(key)); setKey(''); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  if (status.connected) {
    return (
      <div className="inline small muted" style={{ gap: 8, padding: '12px 24px', borderTop: '1px solid var(--border-soft)' }}>
        Live lines are on (The Odds API).
        <button type="button" className="btn btn-sm btn-ghost btn-text-danger" onClick={async () => onChange(await api.removeOddsKey())}>Remove key</button>
      </div>
    );
  }
  return (
    <form onSubmit={save} className="stack" style={{ '--gap': '8px', padding: '14px 24px 18px', borderTop: '1px solid var(--border-soft)' }}>
      <span className="small"><strong>Live lines:</strong> get a free key from <a href="https://the-odds-api.com/" target="_blank" rel="noreferrer">The Odds API</a> (500 requests a month free) and paste it here. It’s stored encrypted on your server.</span>
      <div className="inline" style={{ gap: 8, flexWrap: 'nowrap' }}>
        <input className="input" type="password" autoComplete="off" aria-label="Odds API key" placeholder="Your Odds API key" value={key} onChange={(e) => setKey(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={!key.trim() || busy}>{busy ? 'Checking…' : 'Save'}</button>
      </div>
      {err && <span role="alert" className="small" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
    </form>
  );
}
