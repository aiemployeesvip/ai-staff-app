// Maya (Groceries Manager): the grocery list (saved per business) and real prices and sale prices from
// Kroger's official API (developer.kroger.com: free, covers Kroger, Ralphs, Fred Meyer, King Soopers, Harris
// Teeter, Fry's, Smith's, QFC, Dillons and more). The client id and secret are stored encrypted.
// Nothing here can check out or clip coupons on its own.
import { HttpError } from './auth.js';
import { db } from './db.js';
import { seal, unseal } from './secrets.js';

const KROGER = 'https://api.kroger.com/v1';

// ---------------------------------------------------------------- the list
const clean = (s, n) => String(s ?? '').slice(0, n);
const itemIn = (i) => ({
  id: clean(i.id, 40), name: clean(i.name, 120).trim(), qty: clean(i.qty, 40), aisle: clean(i.aisle, 40), note: clean(i.note, 200),
  done: !!i.done, addedBy: clean(i.addedBy, 40),
  ...(i.price ? { price: { regular: Number(i.price.regular) || null, promo: Number(i.price.promo) || null, store: clean(i.price.store, 80), product: clean(i.price.product, 160), url: /^https:\/\//.test(i.price.url || '') ? clean(i.price.url, 400) : '' } } : {}),
});
export async function getList(businessId) {
  const biz = await db.businesses.findOne({ _id: businessId });
  return biz?.groceryList || [];
}
export async function saveList(businessId, items) {
  if (!Array.isArray(items)) throw new HttpError(400, 'Send the list.');
  const list = items.slice(0, 300).map(itemIn).filter((i) => i.id && i.name);
  await db.businesses.updateOne({ _id: businessId }, { $set: { groceryList: list } });
  return { ok: true, count: list.length };
}

// ---------------------------------------------------------------- Kroger
const tokens = new Map();   // businessId -> { token, until }
async function krogerToken(businessId, creds) {
  const hit = tokens.get(String(businessId));
  if (hit && hit.until > Date.now() + 60_000 && !creds) return hit.token;
  const { clientId, clientSecret } = creds || await krogerCreds(businessId);
  const res = await fetch(`${KROGER}/connect/oauth2/token`, {
    method: 'POST', signal: AbortSignal.timeout(15_000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}` },
    body: 'grant_type=client_credentials&scope=product.compact',
  }).catch(() => null);
  if (!res) throw new HttpError(502, 'Couldn’t reach Kroger.');
  if (res.status === 401 || res.status === 400) throw new HttpError(400, 'Kroger refused that client ID and secret.');
  if (!res.ok) throw new HttpError(502, `Kroger answered ${res.status}.`);
  const d = await res.json();
  tokens.set(String(businessId), { token: d.access_token, until: Date.now() + (d.expires_in || 1800) * 1000 });
  return d.access_token;
}
async function krogerCreds(businessId) {
  const biz = await db.businesses.findOne({ _id: businessId });
  if (!biz?.kroger) throw new HttpError(400, 'Connect Kroger first.');
  return { clientId: unseal(biz.kroger.clientId), clientSecret: unseal(biz.kroger.clientSecret), locationId: biz.kroger.locationId, store: biz.kroger.store };
}
async function kget(businessId, path) {
  const res = await fetch(`${KROGER}${path}`, { headers: { Authorization: `Bearer ${await krogerToken(businessId)}`, Accept: 'application/json' }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!res) throw new HttpError(502, 'Couldn’t reach Kroger.');
  if (res.status === 401) { tokens.delete(String(businessId)); throw new HttpError(502, 'Kroger signed us out; try again.'); }
  if (res.status === 429) throw new HttpError(429, 'Kroger is limiting requests right now; try again in a minute.');
  if (!res.ok) throw new HttpError(502, `Kroger answered ${res.status}.`);
  return res.json();
}
const storeOut = (l) => ({ id: l.locationId, name: l.name, chain: l.chain, address: [l.address?.addressLine1, l.address?.city, l.address?.state, l.address?.zipCode].filter(Boolean).join(', ') });

export async function krogerStatus(businessId) {
  const biz = await db.businesses.findOne({ _id: businessId });
  return biz?.kroger ? { connected: true, store: biz.kroger.store || null, zip: biz.kroger.zip || '' } : { connected: false };
}

/** Save the client id/secret, check them, and find stores near the ZIP. */
export async function connectKroger(businessId, { clientId, clientSecret, zip }) {
  clientId = String(clientId || '').trim(); clientSecret = String(clientSecret || '').trim(); zip = String(zip || '').trim();
  if (!clientId || !clientSecret) throw new HttpError(400, 'Paste the client ID and client secret from your Kroger developer app.');
  if (!/^\d{5}$/.test(zip)) throw new HttpError(400, 'Enter a 5-digit ZIP code so prices match your store.');
  tokens.delete(String(businessId));
  await krogerToken(businessId, { clientId, clientSecret });
  await db.businesses.updateOne({ _id: businessId }, { $set: { kroger: { clientId: seal(clientId), clientSecret: seal(clientSecret), zip } } });
  return findStores(businessId, zip);
}
export async function findStores(businessId, zip) {
  if (!/^\d{5}$/.test(String(zip || ''))) throw new HttpError(400, 'Enter a 5-digit ZIP code.');
  const d = await kget(businessId, `/locations?filter.zipCode.near=${zip}&filter.limit=8`);
  const stores = (d.data || []).map(storeOut);
  if (stores[0]) await db.businesses.updateOne({ _id: businessId, 'kroger.store': { $exists: false } }, { $set: { 'kroger.locationId': stores[0].id, 'kroger.store': stores[0] } });
  return { ...(await krogerStatus(businessId)), stores };
}
export async function pickStore(businessId, store) {
  if (!/^[A-Za-z0-9]{6,12}$/.test(String(store?.id || ''))) throw new HttpError(400, 'Pick a store.');
  const s = { id: store.id, name: clean(store.name, 80), chain: clean(store.chain, 40), address: clean(store.address, 160) };
  await db.businesses.updateOne({ _id: businessId }, { $set: { 'kroger.locationId': s.id, 'kroger.store': s } });
  return krogerStatus(businessId);
}
export async function removeKroger(businessId) {
  tokens.delete(String(businessId));
  await db.businesses.updateOne({ _id: businessId }, { $unset: { kroger: '' } });
  return { connected: false };
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'item';

/** Prices at your Kroger store for each item: → { store, results: [{ item, products: [{ name, size, regular, promo, url, image, aisle }] }] } */
export async function krogerPrices(businessId, items) {
  const { locationId, store } = await krogerCreds(businessId);
  if (!locationId) throw new HttpError(400, 'Pick your Kroger store first.');
  const names = [...new Set((Array.isArray(items) ? items : []).map((i) => String(i || '').trim()).filter(Boolean))].slice(0, 15);
  if (!names.length) throw new HttpError(400, 'Which items?');
  const results = [];
  for (const item of names) {   // one at a time: Kroger's free tier doesn't like bursts
    try {
      const d = await kget(businessId, `/products?filter.term=${encodeURIComponent(item.slice(0, 60))}&filter.locationId=${locationId}&filter.limit=6`);
      const products = (d.data || []).map((p) => {
        const it = (p.items || [])[0] || {};
        const img = (p.images || []).find((x) => x.perspective === 'front') || (p.images || [])[0];
        return {
          name: [p.brand, p.description].filter(Boolean).join(' · ').slice(0, 160), size: it.size || '',
          regular: it.price?.regular || null, promo: it.price?.promo && it.price.promo < it.price.regular ? it.price.promo : null,
          url: `https://www.kroger.com/p/${slug(p.description)}/${p.productId}`,
          image: (img?.sizes || []).find((x) => x.size === 'thumbnail' || x.size === 'small')?.url || null,
          aisle: p.aisleLocations?.[0]?.description || '',
        };
      }).filter((p) => p.regular);
      // On sale first, then cheapest
      products.sort((a, b) => (!!b.promo - !!a.promo) || ((a.promo || a.regular) - (b.promo || b.regular)));
      results.push({ item, products: products.slice(0, 3) });
    } catch (e) { results.push({ item, products: [], error: e.message }); }
  }
  return { store, results };
}
