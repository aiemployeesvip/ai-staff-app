// Raw Chrome DevTools Protocol helpers for READING open tabs in the posting Chrome.
//
// Why not Playwright here: Playwright's connectOverCDP cannot reliably talk to tabs that were opened
// by the user (or before it connected) -- page.url() comes back empty and evaluate() hangs forever, so
// the message/notification readers never see those tabs. Raw CDP over each target's own websocket reads
// them fine, including background/"frozen" tabs. Posting still uses Playwright (agent/browser.js); this
// module is only for the lightweight read + open-a-tab used by the inbox and notifications engines.
import { config } from '../config.js';

const BASE = String(config.posterCdp || 'http://127.0.0.1:9222').replace(/\/$/, '');

async function http(path, { method = 'GET' } = {}) {
  const r = await fetch(BASE + path, { method });
  if (!r.ok) throw new Error(`cdp http ${r.status}`);
  return r.json();
}

/** All open page targets: [{ id, url, title, webSocketDebuggerUrl }]. Throws if Chrome isn't reachable. */
export async function listPageTargets() {
  const all = await http('/json/list');
  return (Array.isArray(all) ? all : []).filter((t) => t.type === 'page' && t.webSocketDebuggerUrl);
}

// Open one websocket, run a sequence of CDP commands via `send(method, params)`, then always close.
function withWs(wsUrl, run, timeoutMs) {
  return new Promise((resolve, reject) => {
    let ws, done = false;
    const finish = (err, val) => { if (done) return; done = true; clearTimeout(to); try { ws && ws.close(); } catch { /* */ } err ? reject(err) : resolve(val); };
    const to = setTimeout(() => finish(new Error('cdp timeout')), timeoutMs);
    try { ws = new WebSocket(wsUrl); } catch (e) { return finish(e); }
    let id = 0; const pend = new Map();
    const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); try { ws.send(JSON.stringify({ id: i, method, params })); } catch (e) { rej(e); } });
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } };
    ws.onerror = () => finish(new Error('cdp ws error'));
    ws.onopen = () => { Promise.resolve().then(() => run(send)).then((v) => finish(null, v), (err) => finish(err)); };
  });
}

/** Run several CDP commands on one target over a single connection: run(send) -> value. */
export const runOnTarget = (wsUrl, run, timeoutMs = 20_000) => withWs(wsUrl, run, timeoutMs);

/** Run an in-page function on a target and return its (JSON-serializable) result. */
export async function evalOnTarget(wsUrl, fn, { timeoutMs = 12_000 } = {}) {
  const expression = `(${fn.toString()})()`;
  return withWs(wsUrl, async (send) => {
    await send('Runtime.enable').catch(() => {});
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return r?.result?.value;
  }, timeoutMs);
}

/** Minimize a Chrome window by its windowId (works after Playwright has disconnected). */
export async function minimizeWindow(windowId) {
  const ver = await http('/json/version').catch(() => null);
  if (!ver?.webSocketDebuggerUrl || windowId == null) return;
  await withWs(ver.webSocketDebuggerUrl, (send) => send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } }), 8_000).catch(() => {});
}

/** Close a tab we opened. */
export async function closeTarget(targetId) {
  const ver = await http('/json/version').catch(() => null);
  const bws = ver?.webSocketDebuggerUrl;
  if (!bws || !targetId) return;
  await withWs(bws, (send) => send('Target.closeTarget', { targetId }), 8_000).catch(() => {});
}

/** Wait until a target's URL matches `re` (or time out). Returns the target or null. */
export async function waitForTarget(targetId, re, timeoutMs = 10_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const t = (await listPageTargets().catch(() => [])).find((x) => x.id === targetId);
    if (t && re.test(t.url)) return t;
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}

/** Open a new background tab at url (used to auto-open an app we need to read). Returns its targetId. */
export async function openTarget(url) {
  const ver = await http('/json/version').catch(() => null);
  const bws = ver?.webSocketDebuggerUrl;
  if (!bws) throw new Error('no browser websocket');
  // Its own window, minimized from the start -- never a new tab popping into the window you're using.
  return withWs(bws, async (send) => {
    let r;
    try { r = await send('Target.createTarget', { url, newWindow: true, background: true, windowState: 'minimized' }); }
    catch { r = await send('Target.createTarget', { url, newWindow: true, background: true }); }   // older Chrome: no windowState
    try {
      const { windowId } = await send('Browser.getWindowForTarget', { targetId: r.targetId });
      await send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } });
    } catch { /* already minimized */ }
    return r?.targetId;
  }, 12_000);
}

/** Show a tab to the person: un-minimize its window and bring it to the front. */
export async function showTarget(targetId) {
  const ver = await http('/json/version').catch(() => null);
  if (!ver?.webSocketDebuggerUrl || !targetId) return false;
  return withWs(ver.webSocketDebuggerUrl, async (send) => {
    try {
      const { windowId } = await send('Browser.getWindowForTarget', { targetId });
      await send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
    } catch { /* */ }
    await send('Target.activateTarget', { targetId }).catch(() => {});
    return true;
  }, 8_000).catch(() => false);
}

/** Open url in a normal (visible) window for the person to use. Returns its targetId. */
export async function openVisible(url) {
  const ver = await http('/json/version').catch(() => null);
  if (!ver?.webSocketDebuggerUrl) throw new Error('no browser websocket');
  return withWs(ver.webSocketDebuggerUrl, async (send) => (await send('Target.createTarget', { url, newWindow: true })).targetId, 10_000);
}
