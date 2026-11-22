// Jules (Crypto Manager): live crypto prices from CoinGecko's free public API (no key, no sign-in).
// Only coin symbols are sent to CoinGecko. Jules reads prices; nothing here can trade, send or withdraw.
import { HttpError } from './auth.js';

// symbol / name → CoinGecko id
const COINS = {
  btc: 'bitcoin', bitcoin: 'bitcoin', eth: 'ethereum', ethereum: 'ethereum', sol: 'solana', solana: 'solana',
  xrp: 'ripple', ripple: 'ripple', ada: 'cardano', cardano: 'cardano', doge: 'dogecoin', dogecoin: 'dogecoin',
  ltc: 'litecoin', litecoin: 'litecoin', dot: 'polkadot', polkadot: 'polkadot', link: 'chainlink', chainlink: 'chainlink',
  avax: 'avalanche-2', avalanche: 'avalanche-2', matic: 'matic-network', polygon: 'matic-network', bnb: 'binancecoin',
  binance: 'binancecoin', trx: 'tron', tron: 'tron', usdc: 'usd-coin', usdt: 'tether', tether: 'tether',
  shib: 'shiba-inu', uni: 'uniswap', uniswap: 'uniswap', atom: 'cosmos', cosmos: 'cosmos', near: 'near', apt: 'aptos',
  arb: 'arbitrum', op: 'optimism', ton: 'the-open-network', xlm: 'stellar', stellar: 'stellar', algo: 'algorand',
};
const LABEL = { bitcoin: 'Bitcoin (BTC)', ethereum: 'Ethereum (ETH)', solana: 'Solana (SOL)', ripple: 'XRP', cardano: 'Cardano (ADA)',
  dogecoin: 'Dogecoin (DOGE)', litecoin: 'Litecoin (LTC)', polkadot: 'Polkadot (DOT)', chainlink: 'Chainlink (LINK)', 'avalanche-2': 'Avalanche (AVAX)',
  'matic-network': 'Polygon (MATIC)', binancecoin: 'BNB', tron: 'TRON (TRX)', 'usd-coin': 'USD Coin (USDC)', tether: 'Tether (USDT)',
  'shiba-inu': 'Shiba Inu (SHIB)', uniswap: 'Uniswap (UNI)', cosmos: 'Cosmos (ATOM)', near: 'NEAR', aptos: 'Aptos (APT)',
  arbitrum: 'Arbitrum (ARB)', optimism: 'Optimism (OP)', 'the-open-network': 'Toncoin (TON)', stellar: 'Stellar (XLM)', algorand: 'Algorand (ALGO)' };
const DEFAULT = ['bitcoin', 'ethereum', 'solana'];

/** Coins mentioned in a message → CoinGecko ids (defaults to BTC/ETH/SOL). */
export function coinsIn(text) {
  const t = ` ${String(text).toLowerCase().replace(/[^a-z0-9\s]/g, ' ')} `;
  const ids = [];
  for (const [word, id] of Object.entries(COINS)) if (t.includes(` ${word} `) && !ids.includes(id)) ids.push(id);
  return ids.length ? ids.slice(0, 12) : DEFAULT;
}

/** Live prices → { coins: [{ id, name, price, change24h, marketCap }], at } */
export async function getPrices(ids) {
  const list = (Array.isArray(ids) ? ids : []).filter((x) => Object.values(COINS).includes(x)).slice(0, 15);
  const use = list.length ? [...new Set(list)] : DEFAULT;
  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${use.join(',')}&vs_currencies=usd&include_24hr_change=true&include_market_cap=true`,
    { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12_000) }).catch(() => null);
  if (!res) throw new HttpError(502, 'Couldn’t reach CoinGecko.');
  if (res.status === 429) throw new HttpError(429, 'CoinGecko is limiting requests right now; try again in a minute.');
  if (!res.ok) throw new HttpError(502, `CoinGecko answered ${res.status}.`);
  const d = await res.json();
  const coins = use.filter((id) => d[id]).map((id) => ({
    id, name: LABEL[id] || id, price: d[id].usd ?? null, change24h: d[id].usd_24h_change ?? null, marketCap: d[id].usd_market_cap ?? null,
  }));
  return { coins, at: new Date().toISOString() };
}
