// EXECUTOR: plain code, no AI. Every action checks that something actually changed and returns
// { ok, changed, detail }:
//   goto(page, url) | click(page, id) | type(page, id, text) | key(page, k) | upload(page, id, file)
//   clickAt(page, x, y) / uploadAt(page, x, y, file) -- the same, by coordinates (GUI-Owl fallback)
// "id" is the number from the observer's latest snapshot (window.__agentEls[id]).
import { settle } from './observer.js';

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a));

// A page fingerprint. A MutationObserver counter is installed once per document; if it's missing
// afterwards, the page navigated (that counts as a change).
async function fingerprint(page) {
  try {
    return await page.evaluate(() => {
      let fresh = false;
      if (!window.__agentMutObs) {
        fresh = true;
        window.__agentMut = 0;
        window.__agentMutObs = new MutationObserver((m) => { window.__agentMut += m.length; });
        window.__agentMutObs.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
      }
      return { url: location.href, mut: window.__agentMut, fresh };
    });
  } catch { return { url: page.url(), mut: -1, fresh: true }; }
}
const didChange = (a, b) => b.fresh || a.url !== b.url || b.mut > a.mut;

async function handleFor(page, id) {
  try {
    const h = await page.evaluateHandle((i) => { const el = (window.__agentEls || [])[i]; return el && el.isConnected ? el : null; }, id);
    return h.asElement();
  } catch { return null; }
}

async function textOf(el) {
  return el.evaluate((e) => (e.value ?? e.innerText ?? '').toString()).catch(() => '');
}

export async function goto(page, url) {
  try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 }); }
  catch (e) { return { ok: false, changed: false, detail: `goto failed: ${e.message.split('\n')[0]}` }; }
  await settle(page);
  const want = (() => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } })();
  const ok = !want || page.url().includes(want);
  return { ok, changed: true, detail: ok ? `at ${page.url()}` : `landed on ${page.url()}` };
}

export async function click(page, id) {
  const el = await handleFor(page, id);
  if (!el) return { ok: false, changed: false, detail: `no element ${id} on the page` };
  const before = await fingerprint(page);
  try {
    await el.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(rnd(40, 120));
    await el.click({ timeout: 6000 });
  } catch (e) { return { ok: false, changed: false, detail: `click blocked: ${e.message.split('\n')[0].slice(0, 120)}` }; }
  await settle(page);
  const after = await fingerprint(page);
  const changed = didChange(before, after);
  return { ok: changed, changed, detail: changed ? 'page changed' : 'clicked but nothing changed' };
}

export async function type(page, id, text) {
  const el = await handleFor(page, id);
  if (!el) return { ok: false, changed: false, detail: `no element ${id} on the page` };
  try {
    await el.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
    await el.click({ timeout: 6000 });
    await page.waitForTimeout(rnd(60, 150));
    if ((await textOf(el)).trim()) { await page.keyboard.press('Control+A'); await page.keyboard.press('Delete'); }
    await page.keyboard.type(text, { delay: rnd(8, 22) });
  } catch (e) { return { ok: false, changed: false, detail: `type blocked: ${e.message.split('\n')[0].slice(0, 120)}` }; }
  await settle(page);
  // Verify the text landed (in the element, or in whatever has focus now).
  const got = (await textOf(el)) || await page.evaluate(() => {
    const a = document.activeElement; return a ? (a.value ?? a.innerText ?? '') : '';
  }).catch(() => '');
  const ok = got.replace(/\s+/g, ' ').includes(text.replace(/\s+/g, ' ').slice(0, 20));
  return { ok, changed: ok, detail: ok ? 'text is in the field' : `text did not land (field has "${got.slice(0, 40)}")` };
}

export async function key(page, k) {
  const before = await fingerprint(page);
  try { await page.keyboard.press(k); } catch (e) { return { ok: false, changed: false, detail: `key failed: ${e.message}` }; }
  await settle(page);
  const after = await fingerprint(page);
  const changed = didChange(before, after);
  return { ok: changed, changed, detail: changed ? 'page changed' : 'nothing changed' };
}

// Attach a file: a file input directly, or click the element and catch the file chooser it opens.
export async function upload(page, id, file) {
  const el = await handleFor(page, id);
  if (!el) return { ok: false, changed: false, detail: `no element ${id} on the page` };
  const before = await fingerprint(page);
  try {
    const isFile = await el.evaluate((e) => e.tagName === 'INPUT' && e.type === 'file');
    if (isFile) await el.setInputFiles(file);
    else {
      const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 8000 }), el.click({ timeout: 6000 })]);
      await chooser.setFiles(file);
    }
  } catch (e) { return { ok: false, changed: false, detail: `upload failed: ${e.message.split('\n')[0].slice(0, 120)}` }; }
  await settle(page, { maxMs: 6000 });
  const after = await fingerprint(page);
  const changed = didChange(before, after);
  return { ok: changed, changed, detail: changed ? 'file attached (page changed)' : 'file set but nothing changed' };
}

// --- by coordinates (used when GUI-Owl had to find the thing)
export async function clickAt(page, x, y) {
  try {
    const before = await fingerprint(page);
    await page.mouse.move(x, y, { steps: 3 });
    await page.waitForTimeout(rnd(40, 120));
    await page.mouse.click(x, y);
    await settle(page);
    const after = await fingerprint(page);
    const changed = didChange(before, after);
    return { ok: changed, changed, detail: changed ? `clicked ${x},${y}; page changed` : `clicked ${x},${y}; nothing changed` };
  } catch (e) { return { ok: false, changed: false, detail: `click at ${x},${y} failed: ${e.message.split('\n')[0].slice(0, 100)}` }; }
}

export async function typeAt(page, x, y, text) {
  try {
    await page.mouse.click(x, y);
    await page.waitForTimeout(rnd(60, 150));
    await page.keyboard.type(text, { delay: rnd(8, 22) });
    await settle(page);
    const got = await page.evaluate(() => { const a = document.activeElement; return a ? (a.value ?? a.innerText ?? '') : ''; }).catch(() => '');
    const ok = got.includes(text.slice(0, 20));
    return { ok, changed: ok, detail: ok ? 'text is in the field' : 'text did not land' };
  } catch (e) { return { ok: false, changed: false, detail: `type at ${x},${y} failed: ${e.message.split('\n')[0].slice(0, 100)}` }; }
}

export async function uploadAt(page, x, y, file) {
  const before = await fingerprint(page);
  try {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 8000 }), page.mouse.click(x, y)]);
    await chooser.setFiles(file);
  } catch (e) { return { ok: false, changed: false, detail: `upload failed: ${e.message.split('\n')[0].slice(0, 120)}` }; }
  await settle(page, { maxMs: 6000 });
  const after = await fingerprint(page);
  const changed = didChange(before, after);
  return { ok: changed, changed, detail: changed ? 'file attached' : 'nothing changed' };
}
