// Live bet lines for Blake (Betting Manager), from The Odds API (the-odds-api.com, free tier: 500 requests a month).
// Blake only reads lines. Nothing here can place a bet.
import { HttpError } from './auth.js';
import { db } from './db.js';
import { seal, unseal } from './secrets.js';

export const SPORTS = {
  nfl: ['americanfootball_nfl', 'NFL'], ncaaf: ['americanfootball_ncaaf', 'College football'],
  nba: ['basketball_nba', 'NBA'], ncaab: ['basketball_ncaab', 'College basketball'], wnba: ['basketball_wnba', 'WNBA'],
  mlb: ['baseball_mlb', 'MLB'], nhl: ['icehockey_nhl', 'NHL'], mma: ['mma_mixed_martial_arts', 'UFC / MMA'],
  epl: ['soccer_epl', 'Premier League'], mls: ['soccer_usa_mls', 'MLS'],
};

const cache = new Map();   // businessId:sport -> { at, data }

export async function oddsKeyStatus(businessId) {
  const biz = await db.businesses.findOne({ _id: businessId });
  return { connected: !!biz?.oddsKey, remaining: biz?.oddsRemaining ?? null };
}

export async function saveOddsKey(businessId, key) {
  key = String(key || '').trim();
  if (!/^[A-Za-z0-9]{16,64}$/.test(key)) throw new HttpError(400, 'That doesn’t look like an Odds API key (letters and numbers only).');
  const res = await fetch(`https://api.the-odds-api.com/v4/sports?apiKey=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!res) throw new HttpError(502, 'Couldn’t reach The Odds API.');
  if (res.status === 401) throw new HttpError(400, 'The Odds API refused that key.');
  if (!res.ok) throw new HttpError(502, `The Odds API answered ${res.status}.`);
  await db.businesses.updateOne({ _id: businessId }, { $set: { oddsKey: seal(key), oddsRemaining: Number(res.headers.get('x-requests-remaining')) || null } });
  return { connected: true };
}

export async function removeOddsKey(businessId) {
  await db.businesses.updateOne({ _id: businessId }, { $unset: { oddsKey: '', oddsRemaining: '' } });
  return { connected: false };
}

const point = (o) => (o ? { point: o.point ?? null, price: o.price } : null);

/** Current lines for one sport: { sport, label, games: [{ id, home, away, start, books: [...] }], remaining } */
export async function getOdds(businessId, sportId) {
  const sport = SPORTS[sportId];
  if (!sport) throw new HttpError(400, 'Pick a sport.');
  const ck = `${businessId}:${sportId}`;
  const hit = cache.get(ck);
  if (hit && Date.now() - hit.at < 90_000) return hit.data;          // lines don't need to be fresher than this, and it saves your quota
  const biz = await db.businesses.findOne({ _id: businessId });
  if (!biz?.oddsKey) throw new HttpError(400, 'Add your Odds API key first.');
  const url = `https://api.the-odds-api.com/v4/sports/${sport[0]}/odds?apiKey=${encodeURIComponent(unseal(biz.oddsKey))}&regions=us&markets=h2h,spreads,totals&oddsFormat=american`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!res) throw new HttpError(502, 'Couldn’t reach The Odds API.');
  if (res.status === 401) throw new HttpError(400, 'The Odds API refused the saved key.');
  if (res.status === 429) throw new HttpError(429, 'Your Odds API plan is out of requests for now.');
  if (!res.ok) throw new HttpError(502, `The Odds API answered ${res.status}.`);
  const remaining = Number(res.headers.get('x-requests-remaining'));
  const raw = await res.json();
  const games = raw.slice(0, 30).map((g) => ({
    id: g.id, home: g.home_team, away: g.away_team, start: g.commence_time,
    books: (g.bookmakers || []).slice(0, 10).map((b) => {
      const m = Object.fromEntries((b.markets || []).map((x) => [x.key, x.outcomes]));
      const by = (k, name) => m[k]?.find((o) => o.name === name);
      return {
        key: b.key, name: b.title,
        moneyline: m.h2h ? { home: by('h2h', g.home_team)?.price ?? null, away: by('h2h', g.away_team)?.price ?? null } : null,
        spread: m.spreads ? { home: point(by('spreads', g.home_team)), away: point(by('spreads', g.away_team)) } : null,
        total: m.totals ? { over: point(by('totals', 'Over')), under: point(by('totals', 'Under')) } : null,
      };
    }),
  }));
  const data = { sport: sportId, label: sport[1], games, remaining: Number.isFinite(remaining) ? remaining : null, live: true, at: new Date().toISOString() };
  if (Number.isFinite(remaining)) db.businesses.updateOne({ _id: businessId }, { $set: { oddsRemaining: remaining } }).catch(() => {});
  cache.set(ck, { at: Date.now(), data });
  return data;
}
