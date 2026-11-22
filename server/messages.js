// MESSAGES: Zoe's unified chat inbox. Reads the latest conversations from the chat apps you're signed
// into in the posting Chrome (WhatsApp, Telegram, ... same browser Playwright attaches to), and can
// forward new messages to your phone by text -- skipping anyone on your ignore list.
//
// Reading is live from the open tabs (no model). Apps without a reader yet show as signed-in with no
// messages. Settings (per-app forwarding, your phone number, the ignore list) live in Mongo.
import { listPageTargets, evalOnTarget, openTarget, closeTarget, waitForTarget, runOnTarget } from './agent/cdp.js';
import { db } from './db.js';
import { queueText } from './outbox.js';

// host = how to spot the tab; read = pulls [{from, text, time, fromYou}] from that app's page.
export const APPS = {
  whatsapp:  { name: 'WhatsApp',          host: 'web.whatsapp.com',   url: 'https://web.whatsapp.com/',               out: /log into whatsapp|link with phone|steps to log in/i, read: readWhatsApp },
  messenger: { name: 'Facebook Messenger', host: 'facebook.com/messages', url: 'https://www.facebook.com/messages/',   out: /log in|continue with facebook|create (new )?account/i, read: readMessenger },
  igdm:      { name: 'Instagram DMs',      host: 'instagram.com/direct', url: 'https://www.instagram.com/direct/inbox/', out: /log in|sign up|phone number, username/i, read: readInstagramDM },
  xdm:       { name: 'X Messages',         host: 'x.com/i/chat',       url: 'https://x.com/i/chat',                    out: /sign in to x|create account|log in to x/i, read: readXDM },
  linkedindm:{ name: 'LinkedIn Messages',  host: 'linkedin.com/messaging', url: 'https://www.linkedin.com/messaging/', out: /sign in|join now/i, read: readLinkedInDM },
  tiktokdm:  { name: 'TikTok Messages',    host: 'tiktok.com/messages', url: 'https://www.tiktok.com/messages',         out: /log in to tiktok/i, read: readTikTokDM },
  telegram:  { name: 'Telegram',          host: 'web.telegram.org',   url: 'https://web.telegram.org/',               out: /log in to telegram|qr code to log/i, read: readTelegram },
  slack:     { name: 'Slack',             host: 'slack.com',          url: 'https://app.slack.com/',                  out: /sign in to slack/i, read: null },
  discord:   { name: 'Discord',           host: 'discord.com',        url: 'https://discord.com/channels/@me',        out: /^log ?in|create an account/i, read: null },
  teams:     { name: 'Teams',             host: 'teams.microsoft.com',url: 'https://teams.microsoft.com/',            out: /sign in|enter your email/i, read: null },
  googlechat:{ name: 'Google Chat',       host: 'chat.google.com',    url: 'https://chat.google.com/',                out: /sign in|choose an account/i, read: null },
};

// All readers below run IN the page (via raw CDP) and return [{ from, text, time, fromYou }].
// They must be self-contained (no outer references) because their source is serialized and evaluated.

// Facebook Messenger: thread links in the "Chats" grid. Each link's text is lines like
// "Gus Mota / Unread message: / gfjufjfhy / · / 18m" (verified against a real DM 2026-11-21).
function readMessenger() {
  const out = [];
  const timeRe = /^(\d+\s*[mhdwy]|\d{1,2}:\d{2}(\s*[ap]m)?|just now|now|yesterday|mon|tue|wed|thu|fri|sat|sun|[a-z]{3} \d{1,2})$/i;
  const links = document.querySelectorAll('[role="grid"][aria-label="Chats"] a[href*="/t/"], [aria-label="Chats"] a[href*="/messages/t/"], [aria-label="Chats"] a[href*="/e2ee/t/"]');
  for (const a of links) {
    if (!/\/t\/\d/.test(a.getAttribute('href') || '')) continue;   // skip the "Chats" header link
    const lines = (a.innerText || '').split('\n').map((t) => t.trim()).filter((t) => t && t !== '·' && !/^unread message:?$/i.test(t) && !/^(active now|active \d+\s*[mhd] ago)$/i.test(t));
    if (!lines.length) continue;
    const from = lines[0];
    const time = lines.length > 1 && timeRe.test(lines[lines.length - 1]) ? lines.pop() : '';
    let text = lines.slice(1).join(' ').replace(/\s+/g, ' ').trim();
    const fromYou = /^you(:|\s+sent)/i.test(text); text = text.replace(/^you:\s*/i, '');
    if (from && from.length < 60) out.push({ from, text: text.slice(0, 160), time, fromYou });
    if (out.length >= 8) break;
  }
  return out;
}

// TikTok messages: [data-e2e=dm-new-conversation-item] rows. Messages from people you don't follow
// land in "Message requests" (a separate group you have to click into; the sender's name is hidden
// there until accepted). Opening that view is read-only -- it does NOT accept the request. The page is
// left in the requests view, so reload it afterwards to get back to the main list for the next read.
async function readTikTokDM() {
  const out = [];
  const grab = (label) => {
    for (const it of document.querySelectorAll('[data-e2e="dm-new-conversation-item"]')) {
      const from = (it.querySelector('[data-e2e="dm-new-conversation-nickname"]')?.innerText || '').trim() || label || 'someone on TikTok';   // TikTok often leaves the name blank in the list
      const text = (it.querySelector('[class*="SpanInfoExtract"]')?.innerText || '').trim().replace(/\s+/g, ' ');
      const sys = /^message request accepted|^you can start chatting|^say hi/i.test(text);   // TikTok system lines
      const time = (it.querySelector('[class*="InfoTime"]')?.innerText || '').trim();
      out.push({ from, text: sys ? '' : text.slice(0, 160), time, fromYou: false });   // empty text = listed in the app, never forwarded
      if (out.length >= 8) break;
    }
  };
  // The names load a few seconds after the list does -- wait for them (max ~6s) before reading.
  const namesIn = async () => {
    // Names load late only on a fresh page: wait up to ~6s the first time, then just a moment.
    const tries = window.__aiNamesWaited ? 2 : 12;
    window.__aiNamesWaited = true;
    for (let i = 0; i < tries; i++) {
      const items = [...document.querySelectorAll('[data-e2e="dm-new-conversation-item"]')];
      if (items.length && items.every((it) => (it.querySelector('[data-e2e="dm-new-conversation-nickname"]')?.innerText || '').trim())) return;
      await new Promise((r) => setTimeout(r, 500));
    }
  };
  await namesIn();
  const req = document.querySelector('[class*="DivRequestGroup"]');
  grab('');
  // Only look inside "Message requests" when it changed (e.g. "You have 2 requests"), and come back
  // with TikTok's own Messages button -- no page reloads.
  const reqText = req ? (req.innerText || '').replace(/\s+/g, ' ').trim() : '';
  if (req && reqText !== window.__aiReqSeen) {
    window.__aiReqSeen = reqText;
    req.click();
    await new Promise((r) => setTimeout(r, 1500));
    await namesIn();
    grab('a message request');
    document.querySelector('[data-e2e="nav-messages"]')?.click();
  }
  return out;
}

// Instagram DMs at /direct/inbox: each conversation is a role=button with an avatar + a relative time.
function readInstagramDM() {
  const out = [];
  const timeRe = /^\d+\s*[mhdw]$|^\d+\s*(min|minute|hour|day|week)/i;
  const skip = /^your note$|^what's new|^note$|^send message$|^requests$/i;
  for (const b of document.querySelectorAll('[role="main"] div[role="button"], div[role="button"]')) {
    const spans = [...b.querySelectorAll('span')].map((s) => (s.innerText || '').trim()).filter(Boolean);
    if (!spans.length) continue;
    const hasImg = !!b.querySelector('img, [role="img"], canvas');
    const hasTime = spans.some((t) => timeRe.test(t));
    const active = spans.slice(1).some((t) => /^active\b/i.test(t));   // no preview, just "Active 22h ago"
    if (!hasImg || (!hasTime && !active)) continue;   // skip buttons that aren't conversations
    const from = spans[0];
    if (!from || from.length >= 50 || skip.test(from)) continue;
    let text = spans.slice(1).find((t) => t && t !== from && t !== '·' && t.length > 1 && !timeRe.test(t)) || '';
    if (/^active\b/i.test(text)) text = '';   // a status, not a message (nothing to forward)
    const fromYou = /^you[:\s]|^sent\b/i.test(text);
    text = text.replace(/^you:\s*/i, '');
    out.push({ from, text: text.slice(0, 160), time: spans.find((t) => timeRe.test(t)) || '', fromYou });
    if (out.length >= 8) break;
  }
  return out;
}

// The inbox list only shows a placeholder like "3 new messages" when several stack up. These previews
// need the thread opened to get the real words.
const PLACEHOLDER_RE = /^\d+\s+new messages?$|^new message$|^sent (an? )?(attachment|photo|video|message)/i;

/** Open the DM thread with `from` in a NEW background tab (your own tab is left alone).
 *  Only ever clicks the conversation row -- never the call/video buttons. Returns { id, thread }. */
async function openInstagramThread(from) {
  const id = await openTarget(await appUrl('igdm'));
  const inbox = await waitForTarget(id, /instagram\.com\/direct/, 10_000);
  if (!inbox) return { id, thread: null };
  let clicked = 'not found';
  for (let i = 0; i < 12 && clicked !== 'clicked'; i++) {   // the list renders a moment after load
    await new Promise((r) => setTimeout(r, 700));
    const t = (await listPageTargets()).find((x) => x.id === id);
    if (!t) break;
    clicked = await evalOnTarget(t.webSocketDebuggerUrl, new Function(`${PICK_JS}
      const rows = [...document.querySelectorAll('div[role="button"]')].filter((b) => b.querySelector('img'));
      const names = rows.map((b) => [...b.querySelectorAll('span')].map((x) => (x.innerText || '').trim()).filter(Boolean)[0] || '');
      const i = pick(${JSON.stringify(String(from))}, names);
      if (i >= 0) { rows[i].click(); return 'clicked'; }
      return 'not found';`)).catch(() => 'not found');
  }
  if (clicked !== 'clicked') return { id, thread: null };
  const thread = await waitForTarget(id, /instagram\.com\/direct\/t\//, 10_000);
  if (thread) await new Promise((r) => setTimeout(r, 2500));   // let the messages + typing box render
  return { id, thread };
}

// In-page: the bubbles in the open thread, split by side. Left = them, right = you.
function threadBubbles() {
  const main = document.querySelector('[role="main"]') || document.body;
  const mb = main.getBoundingClientRect();
  const mid = mb.left + mb.width / 2;
  const them = [], you = [];
  for (const d of main.querySelectorAll('div[dir="auto"]')) {
    const t = (d.innerText || '').trim();
    if (!t || d.querySelector('div[dir="auto"]')) continue;                     // innermost bubbles only
    if (d.closest('[contenteditable], textarea, [role="textbox"]')) continue;   // not the typing box
    const r = d.getBoundingClientRect();
    if (!r.width) continue;
    (r.left + r.width / 2 < mid ? them : you).push(t.slice(0, 300));
  }
  return { them, you };
}

/** Read the other person's messages in a thread (oldest first). */
async function readInstagramThread(from) {
  let id;
  try {
    const o = await openInstagramThread(from); id = o.id;
    if (!o.thread) return [];
    const b = await evalOnTarget(o.thread.webSocketDebuggerUrl, threadBubbles).catch(() => null);
    return Array.isArray(b?.them) ? b.them : [];
  } catch { return []; }
  finally { if (id) await closeTarget(id); }
}

/** Send `text` as a DM reply to `from` on Instagram. Confirms it shows up as your bubble.
 *  Returns { ok, reason? }. */
export async function replyInstagram(from, text, { dryRun = false } = {}) {
  let id;
  try {
    const o = await openInstagramThread(from); id = o.id;
    if (!o.thread) return { ok: false, reason: `couldn't find a conversation with ${from}` };
    const ws = o.thread.webSocketDebuggerUrl;
    const before = (await evalOnTarget(ws, threadBubbles).catch(() => null))?.you?.length ?? 0;
    return await runOnTarget(ws, async (send) => {
      await send('Runtime.enable').catch(() => {});
      // Focus the "Message..." box (and only that box).
      const f = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
        const box = document.querySelector('[role="main"] div[role="textbox"][contenteditable="true"], div[aria-label="Message"][contenteditable="true"], [role="main"] textarea');
        if (!box) return 'no-box';
        box.focus(); return 'ok'; })()` });
      if (f?.result?.value !== 'ok') return { ok: false, reason: "couldn't find the message box" };
      await send('Input.insertText', { text });
      if (dryRun) {   // test mode: clear what we typed, send nothing
        await send('Runtime.evaluate', { expression: `document.execCommand('selectAll'); document.execCommand('delete');` });
        return { ok: true, dryRun: true };
      }
      const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
      await send('Input.dispatchKeyEvent', { type: 'keyDown', ...key, text: '\r' });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
      // Confirm it landed as one of your bubbles.
      for (let i = 0; i < 16; i++) {
        await new Promise((r) => setTimeout(r, 500));
        const r = await send('Runtime.evaluate', { returnByValue: true, expression: `(${threadBubbles.toString()})()` });
        const you = r?.result?.value?.you || [];
        if (you.length > before && you.some((t) => t.includes(text.slice(0, 40)))) return { ok: true };
      }
      return { ok: false, reason: "typed it but couldn't confirm it sent" };
    }, 25_000);
  } catch (e) { return { ok: false, reason: e.message }; }
  finally { if (id) await closeTarget(id); }
}

// The last person whose message was texted to you, so a bare "reply ..." goes back to them.
let lastForwarded = null;   // { appId, from, at }
export const getLastForwarded = () => lastForwarded;

// Last person forwarded per app, so "reply on fb hi" goes to whoever last messaged you on Facebook.
const lastByApp = new Map();   // appId -> from
export const getLastForwardedFor = (appId) => lastByApp.get(appId) || null;

// Short names you can text: "reply on ig/fb/tt/x/ld ..."
export const REPLY_ALIASES = {
  ig: 'igdm', insta: 'igdm', instagram: 'igdm',
  fb: 'messenger', facebook: 'messenger', messenger: 'messenger',
  tt: 'tiktokdm', tiktok: 'tiktokdm', tik: 'tiktokdm',
  x: 'xdm', twitter: 'xdm',
  ld: 'linkedindm', li: 'linkedindm', linkedin: 'linkedindm', lnkd: 'linkedindm',
};

// How to open a thread and type in it, per site (checked against the live pages 2026-11-21).
// shadow = X Chat lives in the shadow root of [data-testid=xchatEmbedRoute].
const REPLY_SITES = {
  igdm:      { rows: 'div[role="button"]', box: '[role="main"] div[role="textbox"][contenteditable="true"], div[aria-label="Message"][contenteditable="true"], [role="main"] textarea' },
  messenger: { rows: '[aria-label="Chats"] a[href*="/t/"]', box: 'div[role="textbox"][contenteditable="true"][aria-label^="Write to"], [role="main"] div[role="textbox"][contenteditable="true"]' },
  xdm:       { rows: 'a[href^="/i/chat/"]', box: 'textarea[data-testid="dm-composer-textarea"], textarea[aria-label="Message"]', shadow: true },
  tiktokdm:  { reuse: true, header: '[data-e2e="dm-new-chat-nickname"], [data-e2e="chat-uniqueid"]', rows: '[data-e2e="dm-new-conversation-item"]', box: 'div[role="textbox"][contenteditable="true"].public-DraftEditor-content, div[role="textbox"][contenteditable="true"][aria-label^="Send a message"]' },
  linkedindm:{ rows: 'li.msg-conversation-listitem, li.msg-conversations-container__convo-item', clickIn: '.msg-conversation-listitem__link, a, [tabindex="0"]', box: '.msg-form__contenteditable[contenteditable="true"], div[role="textbox"][contenteditable="true"][aria-label*="message" i]', sendBtn: 'button.msg-form__send-button' },
};
// In-page helper (as source): pick the row name closest to what you typed, forgiving typos
// ("kelly-hernadez" -> "Kelly-Hernandez"). Returns the index or -1.
const PICK_JS = `
  const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i;
      for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
    return d[b.length]; };
  const score = (want, name) => { const w = norm(want), n = norm(name); if (!w || !n) return 0;
    if (w === n) return 1;
    const sim = 1 - lev(w, n) / Math.max(w.length, n.length);
    const firstOnly = n.split(' ')[0] === w ? 0.9 : 0;              // just "noah"
    const starts = n.startsWith(w) && w.length >= 3 ? 0.85 : 0;     // "noah kel"
    return Math.max(sim, firstOnly, starts); };
  const pick = (want, names) => { let bi = -1, bs = 0;
    names.forEach((nm, i) => { const sc = score(want, nm); if (sc > bs) { bs = sc; bi = i; } });
    return bs >= 0.75 ? bi : -1; };
`;
const ROOT_JS = (site) => site.shadow ? `(document.querySelector('[data-testid="xchatEmbedRoute"]')?.shadowRoot || document)` : 'document';

/** Reply `text` to `from` (or, if from is empty, to the newest conversation) on any chat app.
 *  Opens the inbox in its own minimized window, opens the thread, types, sends, and confirms. */
/** Open a conversation in its own minimized window. Returns { id, ok, to, ws } (close id when done). */
export async function openThread(appId, from) {
  const site = REPLY_SITES[appId];
  // TikTok only loads names in its long-lived inbox window, so reuse that one (and never close it).
  let id, shared = false;
  if (site.reuse) {
    const match = tabMatcher(appId, (await messageUrls())[appId]);
    const t = (await listPageTargets().catch(() => [])).find((x) => match(x.url));
    if (t) { id = t.id; shared = true; }
  }
  if (!id) { id = await openTarget(await appUrl(appId)); await new Promise((r) => setTimeout(r, 6000)); }
  const wsOf = async () => (await listPageTargets()).find((t) => t.id === id)?.webSocketDebuggerUrl;
  // 1) open the conversation (names can render a few seconds late, so keep looking ~8s)
  const opened = await evalOnTarget(await wsOf(), new Function(`return (async () => {
    const want = ${JSON.stringify(String(from || '').toLowerCase().trim())};
    ${PICK_JS}
    let names = [];
    for (let i = 0; i < 28; i++) {
      const root = ${ROOT_JS(site)};
      const rows = [...root.querySelectorAll(${JSON.stringify(site.rows)})];
      names = rows.map((r) => { const lines = (r.innerText || '').split('\\n').map((t) => t.trim()).filter(Boolean);
        return (r.querySelector('[data-e2e="dm-new-conversation-nickname"]')?.innerText || '').trim() || lines.find((l) => !/^\\d+$/.test(l)) || ''; });
      const ready = names.length && names.every(Boolean);   // TikTok names load late
      const idx = !want ? (names[0] ? 0 : -1) : pick(want, names);
      if (idx >= 0 && (ready || i >= 26)) {
        const r = rows[idx];
        const target = ${site.clickIn ? `r.querySelector(${JSON.stringify(site.clickIn)}) || r` : 'r'};
        target.click(); return { ok: true, name: names[idx] };
      }
      await new Promise((res) => setTimeout(res, 500));
    }
    ${site.header ? `
    // Names never showed in the list (TikTok in a background window): open each chat and read its header.
    if (want) {
      const root = ${ROOT_JS(site)};
      const rows = [...root.querySelectorAll(${JSON.stringify(site.rows)})].slice(0, 15);
      for (const r of rows) {
        r.click();
        for (let k = 0; k < 8; k++) {
          await new Promise((res) => setTimeout(res, 400));
          const hs = [...document.querySelectorAll(${JSON.stringify(site.header)})].map((h) => (h.innerText || '').trim()).filter(Boolean);
          if (hs.length) { if (hs.some((h) => pick(want, [h]) === 0)) return { ok: true, name: hs[0] }; break; }
        }
      }
    }` : ''}
    return { ok: false, names: names.filter(Boolean).slice(0, 6) };
  })()`), { timeoutMs: 60_000 }).catch(() => ({ ok: false }));
  if (!opened?.ok) return { id: shared ? null : id, ok: false, reason: from ? `couldn't find a conversation with ${from}${opened?.names?.length ? ` (your chats there: ${opened.names.join(', ')})` : ''}` : 'no conversations found' };
  const to = opened.name;
  await new Promise((r) => setTimeout(r, 3500));
  const ws = await wsOf();
  if (!ws) return { id: shared ? null : id, ok: false, to, reason: 'the window closed' };
  return { id, shared, ok: true, to, ws };
}

// Everything WE send (app Reply, "reply"/"message" texts). The inbox lists show your own last message
// like anyone else's on some sites (TikTok), so forwarding checks this and never texts you your own words.
const sentByUs = new Map();   // 'app|normalized text' -> time
const normMsg = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 120);
export function noteSent(appId, text) {
  const now = Date.now();
  for (const [k, t] of sentByUs) if (now - t > 6 * 3600_000) sentByUs.delete(k);
  sentByUs.set(`${appId}|${normMsg(text)}`, now);
}
function wasSentByUs(appId, text) {
  const n = normMsg(text);
  if (!n) return false;
  for (const k of sentByUs.keys()) {
    const i = k.indexOf('|'), a = k.slice(0, i), t = k.slice(i + 1);
    if (a === appId && (t === n || t.startsWith(n) || n.startsWith(t))) return true;
  }
  return false;
}

/** Type `text` into an open conversation (ws) and send it; confirms it went out. */
async function sendOn(appId, ws, to, text, { dryRun = false } = {}) {
  const site = REPLY_SITES[appId];
  const countJs = `(() => { const root = ${ROOT_JS(site)}; const el = root.firstElementChild || document.body;
    const all = (root === document ? document.body.innerText : [...root.children].map((c) => c.innerText || '').join('\\n'));
    const box = root.querySelector(${JSON.stringify(site.box)}); const boxTxt = box ? (box.value ?? box.innerText ?? '') : '';
    const needle = ${JSON.stringify(text.slice(0, 40))};
    return { n: all.split(needle).length - 1, boxHas: boxTxt.includes(needle), hasBox: !!box }; })()`;
  return await runOnTarget(ws, async (send) => {
    await send('Runtime.enable').catch(() => {});
    const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
    const before = await ev(countJs);
    if (!before?.hasBox) return { ok: false, to, reason: appId === 'linkedindm' ? `${to} doesn't accept replies` : "couldn't find the message box" };
    // 2) type it
    await ev(`(() => { const b = ${ROOT_JS(site)}.querySelector(${JSON.stringify(site.box)}); b.focus(); b.click(); return 1; })()`);
    await send('Input.insertText', { text });
    let st = await ev(countJs);
    if (!st.boxHas) {   // minimized windows sometimes ignore Input.insertText -> type in-page instead
      await ev(`(() => { const b = ${ROOT_JS(site)}.querySelector(${JSON.stringify(site.box)}); b.focus(); document.execCommand('insertText', false, ${JSON.stringify(text)}); return 1; })()`);
      st = await ev(countJs);
    }
    if (!st.boxHas) return { ok: false, to, reason: "couldn't type in the message box" };
    if (dryRun) {
      await ev(`(() => { const b = ${ROOT_JS(site)}.querySelector(${JSON.stringify(site.box)}); b.focus(); if ('value' in b && b.tagName === 'TEXTAREA') { const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(b, ''); b.dispatchEvent(new Event('input', { bubbles: true })); } else { document.execCommand('selectAll'); document.execCommand('delete'); } return 1; })()`);
      return { ok: true, to, dryRun: true };
    }
    // 3) send: Enter, then the Send button if the box didn't clear
    const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
    await send('Input.dispatchKeyEvent', { type: 'keyDown', ...key, text: '\r' });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const now = await ev(countJs);
      if (!now.boxHas && now.n >= before.n + 1) { noteSent(appId, text); return { ok: true, to }; }
      if (i === 4 && now.boxHas && site.sendBtn) await ev(`(() => { const b = document.querySelector(${JSON.stringify(site.sendBtn)}); if (b && !b.disabled) b.click(); return 1; })()`);
    }
    return { ok: false, to, reason: "typed it but couldn't confirm it sent" };
  }, 30_000);
}

export async function replyDM(appId, from, text, { dryRun = false } = {}) {
  if (appId === 'igdm') {
    let to = from || lastByApp.get('igdm');
    if (!to) {   // nobody forwarded yet (e.g. after a restart) -> the newest conversation that isn't you
      const ib = await readInbox({ open: ['igdm'] }).catch(() => null);
      const convs = ib?.apps?.find((a) => a.id === 'igdm')?.conversations || [];
      to = (convs.find((c) => !c.fromYou) || convs[0])?.from;
    }
    if (!to) return { ok: false, reason: 'no Instagram conversation found -- text: reply on ig to NAME: message' };
    const r = await replyInstagram(to, text, { dryRun });
    if (r.ok && !dryRun) noteSent('igdm', text);
    return { ...r, to };
  }
  const app = APPS[appId], site = REPLY_SITES[appId];
  if (!app || !site) return { ok: false, reason: 'replying is not set up for that app' };
  let id;
  try {
    const o = await openThread(appId, from); id = o.shared ? null : o.id;
    if (!o.ok) return { ok: false, to: o.to, reason: o.reason };
    const { to, ws } = o;
    return await sendOn(appId, ws, to, text, { dryRun });
  } catch (e) { return { ok: false, reason: e.message }; }
  finally { if (id) await closeTarget(id); }
}

// How many of the other person's messages we've already texted you, per thread, so each goes out once.
const threadSeen = new Map();   // 'igdm|from' -> count of their messages seen

// LinkedIn Messages: the conversation list at /messaging (checked against the live page).
function readLinkedInDM() {
  const out = [];
  for (const r of document.querySelectorAll('li.msg-conversation-listitem, li.msg-conversations-container__convo-item')) {
    const from = r.querySelector('.msg-conversation-listitem__participant-names, .msg-conversation-card__participant-names')?.innerText?.trim();
    let text = (r.querySelector('.msg-conversation-card__message-snippet, .msg-conversation-card__message-snippet-body')?.innerText || '').trim();
    text = text.replace(/^via linkedin\s*•\s*/i, '').replace(/\s+/g, ' ');
    const fromYou = /^you:\s/i.test(text);
    text = text.replace(/^you:\s*/i, '');
    const first = (from || '').split(/\s+/)[0];   // LinkedIn prefixes the snippet with "Noah: "
    if (first && text.toLowerCase().startsWith(first.toLowerCase() + ':')) text = text.slice(first.length + 1).trim();
    const time = r.querySelector('time, .msg-conversation-listitem__time-stamp')?.innerText?.trim() || '';
    if (from) out.push({ from, text: text.slice(0, 160), time, fromYou });
    if (out.length >= 8) break;
  }
  return out;
}

// X (Twitter) Messages: conversation rows.
function readXDM() {
  // X Chat (x.com/i/chat) renders inside a shadow root on [data-testid=xchatEmbedRoute].
  // Row text = "Name / 4m / You: hi" (verified 2026-11-21).
  const root = document.querySelector('[data-testid="xchatEmbedRoute"]')?.shadowRoot || document;
  const timeRe = /^(\d+\s*[smhdw]|now|just now|yesterday|\d{1,2}:\d{2}(\s*[ap]m)?|[a-z]{3} \d{1,2}(, \d{4})?)$/i;
  const out = [];
  for (const row of root.querySelectorAll('[data-testid^="dm-conversation-item-"]')) {
    const lines = (row.innerText || '').split('\n').map((t) => t.trim()).filter(Boolean);
    if (!lines.length) continue;
    const from = lines[0];
    const ti = lines.findIndex((t, i) => i > 0 && timeRe.test(t));
    const time = ti > 0 ? lines[ti] : '';
    let text = lines.filter((_, i) => i > 0 && i !== ti).join(' ').replace(/\s+/g, ' ').trim();
    const fromYou = /^you:\s/i.test(text); text = text.replace(/^you:\s*/i, '');
    if (from) out.push({ from, text: text.slice(0, 160), time, fromYou });
    if (out.length >= 8) break;
  }
  return out;
}

function readWhatsApp() {
  const out = [];
  for (const cell of document.querySelectorAll('#pane-side [role="gridcell"], #pane-side [role="row"]')) {
    const titles = [...cell.querySelectorAll('span[title]')].map((s) => s.getAttribute('title')).filter(Boolean);
    const from = titles[0];
    const msgs = [...cell.querySelectorAll('span[dir="auto"], span[dir="ltr"]')].map((s) => s.innerText).filter(Boolean);
    let text = msgs.find((m) => m !== from) || '';
    const fromYou = /^you:\s/i.test(text);
    text = text.replace(/^you:\s*/i, '');
    if (from) out.push({ from, text: text.slice(0, 160), time: '', fromYou });
    if (out.length >= 8) break;
  }
  return out;
}

function readTelegram() {
  const out = [];
  for (const li of document.querySelectorAll('.chatlist .ListItem, ul.chatlist > li, .chatlist-chat')) {
    const from = li.querySelector('.user-title, .peer-title, h3')?.innerText?.trim();
    let text = (li.querySelector('.last-message, .dialog-subtitle, .subtitle')?.innerText || '').trim();
    const fromYou = /^you:\s/i.test(text);
    text = text.replace(/^you:\s*/i, '').replace(/\s+/g, ' ');
    const time = li.querySelector('.time, .dialog-date')?.innerText?.trim() || '';
    if (from) out.push({ from, text: text.slice(0, 160), time, fromYou });
    if (out.length >= 8) break;
  }
  return out;
}

// Read the visible body text of a target (to tell signed-in from the logged-out page).
// Signed-out check: a login form (password box), or the login wording at the TOP of the page. Not just
// "log in" anywhere -- notifications like "Someone tried to log in" and DMs would trip that.
const pageState = () => ({ head: (document.body?.innerText || '').slice(0, 600), pw: !!document.querySelector('input[type="password"]') });
const signedInFrom = (app, st) => !!st && !st.pw && !app.out.test(st.head || '');

// ---- Pages are opened only while they're needed, then closed (they hold a lot of memory). ----
// Every inbox/notifications page WE open is tracked here with when it was last used; a reaper closes
// any that sat unused for a minute. The Messages tab keeps its pages alive while you're looking at it
// (it re-reads every 45s). TikTok only fills in names on a page that has been open a while, so its
// window is held open until the names show (at most 10 minutes), then closes like the rest.
const ownTabs = new Map();   // targetId -> last used (ms)
const HOLD_FOR_NAMES = /tiktok\.com\/messages/;   // TikTok fills in names late: keep it until they show
const holdTabs = new Map();   // targetId -> opened at (held open until names load, max 10 min)
const HOLD_MAX_MS = 10 * 60_000;
const IDLE_CLOSE_MS = Number(process.env.TAB_IDLE_CLOSE_MS) || 90_000;
export const touchTab = (id) => { if (ownTabs.has(id)) ownTabs.set(id, Date.now()); };
// A background check is done with its pages: close them at the next reaper pass (~20s) -- unless the
// Messages tab used them in the last 45s (you're looking at them).
const releaseTab = (id, opened) => { const prev = ownTabs.get(id); if (prev == null) return; if (opened || Date.now() - prev > 45_000) ownTabs.set(id, 0); };
async function openOwn(url) { const id = await openTarget(url); if (id) { ownTabs.set(id, Date.now()); if (HOLD_FOR_NAMES.test(url)) holdTabs.set(id, Date.now()); } return id; }
const tabReaper = setInterval(async () => {
  const now = Date.now();
  for (const [id, at] of ownTabs) {
    if (now - at < IDLE_CLOSE_MS) continue;
    if (holdTabs.has(id) && now - holdTabs.get(id) < HOLD_MAX_MS) continue;   // TikTok still waiting for names
    holdTabs.delete(id);
    if ([...sessions.values()].some((s) => s.id === id)) continue;   // a conversation open in the app
    ownTabs.delete(id);
    await closeTarget(id).catch(() => {});
  }
}, 20_000);
if (tabReaper.unref) tabReaper.unref();
/** On startup: windows left open by an earlier run (inboxes, notification pages) become ours to close. */
export async function adoptLeftoverTabs() {
  const hosts = [...Object.values(APPS), ...Object.values(NOTIF_APPS)].map((a) => a.host).filter(Boolean);
  const ts = await listPageTargets().catch(() => []);
  let n = 0;
  for (const t of ts) if (hosts.some((h) => t.url.includes(h)) && !ownTabs.has(t.id)) { ownTabs.set(t.id, Date.now()); n++; }
  return n;
}

// The inbox URL for an app: the one you set on "Messenger log in", else our default.
let urlCache = { at: 0, urls: {} };
async function messageUrls() {
  if (Date.now() - urlCache.at < 15_000) return urlCache.urls;
  const biz = await db.businesses?.findOne({}).catch(() => null);
  const s = biz ? await getSettings(biz._id).catch(() => null) : null;
  urlCache = { at: Date.now(), urls: s?.messageUrls || {} };
  return urlCache.urls;
}
export const clearUrlCache = () => { urlCache.at = 0; };
async function appUrl(appId) {
  const u = String((await messageUrls())[appId] || '').trim();
  return /^https?:\/\/[^\s]+$/i.test(u) ? u : APPS[appId]?.url;
}
// Which open tab is this app's inbox? Our built-in host, or the host+path of your custom URL.
function tabMatcher(appId, customUrl) {
  const keys = [APPS[appId]?.host].filter(Boolean);
  try { if (customUrl) { const u = new URL(customUrl); keys.push((u.host.replace(/^www\./, '') + u.pathname).replace(/\/+$/, '')); } } catch { /* */ }
  return (url) => keys.some((k) => String(url).includes(k));
}
const openedFor = new Map();   // appId -> targetId we opened (never open a second one while it's alive)
const justOpened = new Set();  // targetIds opened in this read (still loading)

/** Live read of every chat app. Returns { ok, apps:[{ id, name, signedIn, hasReader, open, conversations }] }. */
export async function readInbox({ open = [], transient = false } = {}) {
  let targets;
  try { targets = await listPageTargets(); } catch { return { ok: false, reason: 'posting-chrome-closed', apps: [] }; }
  const urls = await messageUrls();
  // Open the tabs we're asked to watch but that aren't open yet, so new messages get caught.
  let opened = false;
  for (const id of open) {
    const app = APPS[id]; if (!app?.url) continue;
    const match = tabMatcher(id, urls[id]);
    if (targets.some((t) => match(t.url))) continue;
    if (targets.some((t) => t.id === openedFor.get(id))) continue;   // ours, still loading/redirecting
    try { const tid = await openOwn(await appUrl(id)); openedFor.set(id, tid); justOpened.add(tid); opened = true; } catch { /* */ }
  }
  if (opened) { await new Promise((r) => setTimeout(r, 3500)); targets = await listPageTargets().catch(() => targets); }
  const apps = [];
  for (const [id, app] of Object.entries(APPS)) {
    const match = tabMatcher(id, urls[id]);
    const t = targets.find((x) => match(x.url)) || targets.find((x) => x.id === openedFor.get(id));
    let signedIn = false, conversations = [];
    if (t) {
      const fresh = justOpened.has(t.id);
      if (!transient) touchTab(t.id); else releaseTab(t.id, fresh);
      // A page we just opened needs a few seconds to fill in its conversation list.
      for (let i = 0; i < (fresh ? 8 : 1); i++) {
        if (i) await new Promise((r) => setTimeout(r, 1500));
        const st = await evalOnTarget(t.webSocketDebuggerUrl, pageState).catch(() => null);
        signedIn = signedInFrom(app, st);
        if (signedIn && app.read) conversations = (await evalOnTarget(t.webSocketDebuggerUrl, app.read).catch(() => [])) || [];
        if (conversations.length || (st && !signedIn && (st.pw || i >= 3))) break;
      }
      justOpened.delete(t.id);
      if (holdTabs.has(t.id) && signedIn && conversations.every((c) => c.from && !/^someone on tiktok$|^a message request$/i.test(c.from))) holdTabs.delete(t.id);   // names are in
    }
    apps.push({ id, name: app.name, signedIn, hasReader: !!app.read, open: !!t, defaultUrl: app.url, conversations });
  }
  return { ok: true, apps };
}

export const CHECK_CHOICES = ['always', '15', '30', '60', '240', '480', '720', '1440'];
// 'always' = pages stay open, checked every minute (notifications every 2). Otherwise pages open just for the check.
const checkPlan = (s) => { const v = String(s?.checkEvery || 'always'); return v === 'always' ? { always: true, msgMs: 45_000, notifMs: 45_000 } : { always: false, msgMs: Number(v) * 60_000, notifMs: Number(v) * 60_000 }; };
const DEFAULT_SETTINGS = {
  forwardPhone: '',        // the phone number message/notification forwarding texts
  apps: {},                // chat message forwarding: { <chatId>: { forward: bool } }
  ignore: [],              // senders never forwarded (chat messages)
  messageUrls: {},         // direct-to-DM URL per chat app: { <chatId>: 'https://...' }
  customSites: [],         // user-added Site tabs: [{ id, name, url }]
  notify: {},              // per-site notification forwarding: { <siteId>: { forward: bool } }
  commandPhones: [],       // numbers allowed to text commands (Morgan posts, replies). Empty = just forwardPhone.
  checkEvery: 'always',
  textnowNumber: '',       // the free TextNow number the AI texts from (shown on Phone setup)    // how often to check messages + notifications: 'always' or minutes (15, 30, 60, 240, 480, 720, 1440)
};

const last10 = (v) => String(v || '').replace(/\D/g, '').slice(-10);
/** Is `from` allowed to text commands? Locked to commandPhones, or to forwardPhone if that list is empty. */
export function isAllowedSender(settings, from) {
  const f = last10(from);
  if (f.length !== 10) return false;
  const list = (settings?.commandPhones?.length ? settings.commandPhones : [settings?.forwardPhone]).map(last10).filter((n) => n.length === 10);
  return list.includes(f);
}
export async function getSettings(businessId) {
  const d = await db.messageSettings.findOne({ businessId }).catch(() => null);
  return { ...DEFAULT_SETTINGS, ...(d || {}), businessId: undefined, _id: undefined };
}
// Partial save: only the keys present in `patch` are changed, so each panel can save on its own.
export async function saveSettings(businessId, patch) {
  const set = { updatedAt: new Date() };
  if ('forwardPhone' in patch) set.forwardPhone = String(patch.forwardPhone || '').slice(0, 40);
  if ('commandPhones' in patch) set.commandPhones = [...new Set((Array.isArray(patch.commandPhones) ? patch.commandPhones : [])
    .map((n) => String(n || '').replace(/\D/g, '').slice(-10)).filter((n) => n.length === 10))].slice(0, 10);
  if ('apps' in patch && patch.apps && typeof patch.apps === 'object') set.apps = patch.apps;
  if ('notify' in patch && patch.notify && typeof patch.notify === 'object') set.notify = patch.notify;
  if ('messageUrls' in patch && patch.messageUrls && typeof patch.messageUrls === 'object') { set.messageUrls = patch.messageUrls; urlCache.at = 0; }
  if ('textnowNumber' in patch) set.textnowNumber = String(patch.textnowNumber || '').replace(/[^\d+() -]/g, '').slice(0, 20);
  if ('checkEvery' in patch) set.checkEvery = CHECK_CHOICES.includes(String(patch.checkEvery)) ? String(patch.checkEvery) : 'always';
  if ('ignore' in patch) set.ignore = (Array.isArray(patch.ignore) ? patch.ignore : [])
    .map((e) => (typeof e === 'string' ? { who: e } : e))
    .map((e) => ({ who: String(e.who || '').slice(0, 80), site: String(e.site || '').slice(0, 120) }))
    .filter((e) => e.who).map((e) => (e.site ? e : { who: e.who })).slice(0, 200);
  if ('customSites' in patch) set.customSites = (Array.isArray(patch.customSites) ? patch.customSites : [])
    .map((s) => ({ id: String(s.id || '').slice(0, 40), name: String(s.name || '').slice(0, 60), url: String(s.url || '').slice(0, 300), kind: s.kind === 'chat' ? 'chat' : 'site' }))
    .filter((s) => s.id && s.url).slice(0, 50);
  await db.messageSettings.updateOne({ businessId }, { $set: { businessId, ...set } }, { upsert: true });
  return getSettings(businessId);
}

// Is this sender ignored for this app? Entries are { who, site? } (plain strings tolerated as { who }).
// `who` matches the sender by name / number / username (substring). If `site` is set, the rule only
// applies when it matches this app's id, name or host (e.g. "whatsapp" or "web.whatsapp.com").
function ignored(from, app, list) {
  const f = String(from || '').toLowerCase();
  const hay = `${app.id} ${app.name} ${app.host || ''}`.toLowerCase();
  return list.some((e) => {
    const who = (typeof e === 'string' ? e : e.who || '').toLowerCase().trim();
    const site = (typeof e === 'string' ? '' : e.site || '').toLowerCase().trim();
    if (!who || !f.includes(who)) return false;
    if (site && !hay.includes(site)) return false;
    return true;
  });
}

// ---- Forwarding: watch for new incoming messages and text them to you ----
// Dedup so the same message is never texted twice. Keys are app|from|text; kept with a timestamp.
const seen = new Map();       // key -> ms
const primed = new Set();     // app ids whose current backlog has been learned (so enabling forward later doesn't blast it)
const SEEN_TTL = 24 * 3600_000;
let fwdTimer = null;

// A conversation's time token ("now", "just now", "3m") that means it arrived in the last ~5 minutes.
// Used so a message that just came in still texts you even if the engine only started a moment ago.
function isRecent(time) {
  const t = String(time || '').toLowerCase().trim();
  if (!t) return false;
  if (/just now|^now$|^active now/.test(t)) return true;
  const m = t.match(/^(\d+)\s*m(in)?\b/);
  if (m) return Number(m[1]) <= 5;
  const hm = t.match(/^(\d{1,2}):(\d{2})\s*([ap]m)?$/);   // "14:01" / "2:01 pm" = today (TikTok)
  if (!hm) return false;
  let h = Number(hm[1]); if (hm[3] === 'pm' && h < 12) h += 12; if (hm[3] === 'am' && h === 12) h = 0;
  const d = new Date(); d.setHours(h, Number(hm[2]), 0, 0);
  const ago = Date.now() - d.getTime();
  return ago >= -60_000 && ago <= 6 * 60_000;
}

let forwarding = false;   // a sweep that opens threads can take a while; never run two at once
export async function forwardOnce(opts = {}) {
  if (forwarding) return;
  forwarding = true;
  try { await forwardSweep(opts); } finally { forwarding = false; }
}

async function forwardSweep({ log = () => {} } = {}) {
  // one business for now (the TextNow owner); forwarding needs a phone to send to
  const biz = await db.businesses.findOne({}).catch(() => null);
  if (!biz) return;
  const s = await getSettings(biz._id);
  const onApps = new Set(Object.entries(s.apps).filter(([, a]) => a?.forward).map(([id]) => id));
  for (const id of [...primed]) if (!onApps.has(id)) primed.delete(id);   // app turned off -> re-learn when turned back on
  if (!s.forwardPhone || !onApps.size) return;
  const inbox = await readInbox({ open: [...onApps], transient: !checkPlan(s).always });
  if (!inbox.ok) return;
  const now = Date.now();
  for (const [k, t] of seen) if (now - t > SEEN_TTL) seen.delete(k);
  for (const app of inbox.apps) {
    if (!onApps.has(app.id)) continue;
    const learning = !primed.has(app.id);   // first sweep for this app: record its backlog, don't text it to you
    for (const c of app.conversations) {
      if (c.fromYou || !c.text) continue;
      const key = `${app.id}|${c.from}|${c.text}`;
      if (seen.has(key)) continue;
      seen.set(key, now);
      if (wasSentByUs(app.id, c.text)) continue;   // your own reply (sent from the app or by text)
      if (learning && !isRecent(c.time)) continue;   // first sweep: skip old backlog, but still text just-arrived messages
      if (ignored(c.from, { id: app.id, name: app.name, host: APPS[app.id]?.host || '' }, s.ignore)) continue;
      if (app.id === 'tiktokdm') {
        // TikTok's list doesn't say who wrote the last message: look in the chat (yours are on the right).
        const th = await readThread('tiktokdm', c.from).catch(() => null);
        const last = th?.ok ? th.messages[th.messages.length - 1] : null;
        if (last?.you) { log(`skipped TikTok message to ${c.from}: it's yours`); continue; }
      }
      let body = c.text;
      if (app.id === 'igdm' && PLACEHOLDER_RE.test(c.text)) {
        // "3 new messages" -> open the thread and send what they actually said
        const n = parseInt(c.text, 10) || 1;
        const theirs = await readInstagramThread(c.from);
        const tkey = `igdm|${c.from}`;
        const prev = threadSeen.get(tkey);
        const fresh = prev != null && prev <= theirs.length ? theirs.slice(prev) : theirs.slice(-n);
        if (theirs.length) threadSeen.set(tkey, theirs.length);
        if (fresh.length) body = fresh.join(' / ');
      }
      const SHORT = { igdm: 'ig', messenger: 'fb', tiktokdm: 'tt', xdm: 'x', linkedindm: 'ld' };
      const hint = SHORT[app.id] ? `\n(To answer, text: reply on ${SHORT[app.id]} your message)` : '';
      await queueText(s.forwardPhone, `New message on ${app.name} from ${c.from}: ${body}`.slice(0, 600) + hint);
      lastForwarded = { appId: app.id, from: c.from, at: Date.now() };
      lastByApp.set(app.id, c.from);
      log(`forwarded ${app.name} message from ${c.from}`);
    }
    primed.add(app.id);
  }
}

export function startMessageForwarding(everyMs = Number(process.env.MSG_FORWARD_MS) || 120_000, { log = () => {} } = {}) {
  if (fwdTimer) return;
  let last = 0;
  const tick = async () => {
    const biz = await db.businesses?.findOne({}).catch(() => null);
    const plan = checkPlan(biz ? await getSettings(biz._id).catch(() => null) : null);
    const every = process.env.MSG_FORWARD_MS ? Number(process.env.MSG_FORWARD_MS) : plan.msgMs;
    if (Date.now() - last < every) return;
    last = Date.now();
    await forwardOnce({ log });
  };
  fwdTimer = setInterval(() => tick().catch(() => {}), 30_000);
  if (fwdTimer.unref) fwdTimer.unref();
  setTimeout(() => tick().catch(() => {}), 15_000);
  // Windows an earlier run left open get closed once they've sat unused for a minute.
  setTimeout(() => adoptLeftoverTabs().then((n) => n && log(`closing ${n} leftover inbox/notification window(s) when idle`)).catch(() => {}), 5_000);
}

// ---- Notifications: likes / comments / follows / mentions on the social accounts ----
// Separate from chat DMs above. Reads each site's notifications page and texts you on new ones.
// `host` spots (or we open) the notifications tab; `out` = the logged-out page; `read` pulls [{text}].
// How each site's notifications are watched WITHOUT reloading pages:
//  badge()   -> the live unread count in the site's own menu (null = the site shows none)
//  refresh() -> a soft, in-page way to pull the newest list (clicks the site's own button; no reload)
//  after()   -> tidy up after reading (e.g. close a dropdown)
// The list is only refreshed when the badge goes up. Facebook's page updates itself; Instagram shows no
// count, so it gets one quiet reload every 15 minutes (minimized window, nothing pops up).
export const NOTIF_APPS = {
  facebook:  { name: 'Facebook',  host: 'facebook.com/notifications',  url: 'https://www.facebook.com/notifications',  out: /log in(to| to) facebook|create new account|forgotten password|forgot password/i, read: readFacebookNotifs },
  instagram: { name: 'Instagram', host: 'instagram.com/notifications', url: 'https://www.instagram.com/notifications/', out: /don.t have an account|sign up to see|forgot password|log in with facebook/i, read: readInstagramNotifs, slowReloadMin: 15 },
  x:         { name: 'X',         host: 'x.com/notifications',         url: 'https://x.com/notifications',             out: /sign in to x|log in to x|create account/i, read: readXNotifs,
               badge: () => { const a = document.querySelector('[data-testid="AppTabBar_Notifications_Link"]')?.getAttribute('aria-label') || ''; const m = a.match(/(\d+)/); return m ? +m[1] : 0; },
               refresh: () => { document.querySelector('[data-testid="AppTabBar_Notifications_Link"]')?.click(); return 1; } },
  linkedin:  { name: 'LinkedIn',  host: 'linkedin.com/notifications',  url: 'https://www.linkedin.com/notifications/',  out: /sign in to linkedin|join now|new to linkedin/i, read: readLinkedInNotifs,
               badge: () => { const e = [...document.querySelectorAll('[aria-label^="Notifications,"]')][0]; const m = (e?.getAttribute('aria-label') || '').match(/(\d+)\s+new/); return m ? +m[1] : (e ? 0 : null); },
               refresh: () => { document.querySelector('a[href*="/notifications/"][aria-label^="Notifications"], a[href*="/notifications/"]')?.click(); return 1; } },
  tiktok:    { name: 'TikTok',    host: 'tiktok.com/messages',         url: 'https://www.tiktok.com/messages',         out: /log in to tiktok/i, read: readTikTokNotifs,
               badge: () => { const m = (document.querySelector('[data-e2e="inbox-icon"]')?.getAttribute('aria-label') || '').match(/(\d+)\s+unread/); return m ? +m[1] : 0; },
               refresh: () => { document.querySelector('[data-e2e="inbox-icon"]')?.click(); return 1; },
               after: () => { document.querySelector('[data-e2e="inbox-icon"]')?.click(); return 1; } },
  youtube:   { name: 'YouTube',   host: 'youtube.com/feed/you',        url: 'https://www.youtube.com/feed/you',        out: /^sign in$/im, read: readYouTubeNotifs,
               badge: () => { const b = document.querySelector('ytd-notification-topbar-button-renderer'); if (!b) return null; const m = (b.innerText || '').match(/(\d+)/) || (b.querySelector('button')?.getAttribute('aria-label') || '').match(/(\d+)/); return m ? +m[1] : 0; },
               refresh: () => { document.querySelector('ytd-notification-topbar-button-renderer button, button[aria-label^="Notifications"]')?.click(); return 1; },
               after: () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.querySelector('ytd-notification-topbar-button-renderer button')?.click(); return 1; } },
};

// Notification readers also run IN the page (raw CDP) and return [{ text }]. Self-contained.

// Facebook notifications list. DOM is obfuscated, so take each notification row's text.
function readFacebookNotifs() {
  // Row text is lines like "Unread / Aiemployees.vip has 2 new views. / 4h·Aiemployees.vip" (checked live 2026-11-21).
  const out = [], seen = new Set();
  const rows = document.querySelectorAll('[role="main"] a[role="link"], [role="feed"] [role="article"], div[aria-label="Notifications"] a[role="link"]');
  for (const row of rows) {
    const lines = (row.innerText || '').split('\n').map((l) => l.trim()).filter(Boolean);
    let time = '';
    const keep = lines.filter((l) => {
      if (/^(unread|new|see all|see previous notifications|mark as read)$/i.test(l)) return false;
      if (/^\d+\s?[smhdwy]\b/.test(l) || /^(just now|yesterday)\b/i.test(l)) { time = time || l.split('·')[0].trim(); return false; }
      return true;
    });
    let text = keep.join(' ').replace(/\s+/g, ' ').trim().replace(/^(unread|new)\s*/i, '');
    // Lines can run together ("...new views.4h·Aiemployees.vip"): split the time (and what follows "·") off the end.
    const m = text.match(/^(.*?\D)(\d+\s?[smhdwy])(·[^·]*)?$/);
    if (m) { text = m[1].trim(); time = time || m[2]; }
    if (/^see (all|previous)/i.test(text)) continue;
    if (!text || text.length < 6 || text.length > 260 || seen.has(text)) continue;
    seen.add(text);
    out.push({ text: text.slice(0, 200), time });
    if (out.length >= 10) break;
  }
  return out;
}

// Instagram activity / notifications.
function readInstagramNotifs() {
  // Each notification is one span like "mukesh_kumar_x1 started following you. 4h" (checked live 2026-11-21).
  const out = [], seen = new Set();
  const timed = (x) => /\s\d+\s?[smhdw]$/.test(x);
  for (const sp of document.querySelectorAll('[role="main"] span, span')) {
    const t = (sp.innerText || '').replace(/\s+/g, ' ').trim();
    if (t.length < 8 || t.length > 300 || !timed(t) || !/\s\S+\s/.test(t)) continue;
    if ([...sp.querySelectorAll('span')].some((c) => { const ct = (c.innerText || '').replace(/\s+/g, ' ').trim(); return ct.length >= 8 && timed(ct); })) continue;   // innermost only
    const time = t.match(/(\d+\s?[smhdw])$/)[1];
    const text = t.slice(0, -time.length).trim().replace(/\.$/, '');
    if (seen.has(text)) continue;
    seen.add(text);
    out.push({ text: text.slice(0, 180), time });
    if (out.length >= 10) break;
  }
  return out;
}

// LinkedIn notifications: obfuscated classes, so take the innermost blocks that end in a time ("59m").
function readLinkedInNotifs() {
  const out = [], seen = new Set();
  const timeRe = /^\d+\s?(m|h|d|w|mo|y)$/;
  const main = document.querySelector('main') || document.body;
  const blocks = [...main.querySelectorAll('div, article, li')].filter((el) => {
    const lines = (el.innerText || '').split('\n').map((l) => l.trim()).filter(Boolean);
    return lines.length >= 2 && lines.length <= 6 && timeRe.test(lines[lines.length - 1]);
  });
  for (const el of blocks) {
    if (blocks.some((o) => o !== el && el.contains(o))) continue;   // innermost only
    const lines = (el.innerText || '').split('\n').map((l) => l.trim()).filter(Boolean);
    const time = lines.pop();
    const text = lines.filter((l) => !/^(powered by premium|view jobs|see all views)$/i.test(l)).join(' ').replace(/\s+/g, ' ').replace(/\s*See all views\.?$/i, '').trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push({ text: text.slice(0, 200), time });
    if (out.length >= 10) break;
  }
  return out;
}

// X notifications timeline (cells). Empty for a new account ("Nothing to see here").
function readXNotifs() {
  const out = [], seen = new Set();
  for (const c of document.querySelectorAll('[data-testid="primaryColumn"] [data-testid="cellInnerDiv"]')) {
    const art = c.querySelector('article, [data-testid="notification"]');
    if (!art) continue;
    const text = (art.innerText || '').split('\n').map((l) => l.trim()).filter((l) => l && !/^(·|\d+[smhd]|more)$/i.test(l)).slice(0, 3).join(' ').replace(/\s+/g, ' ').trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push({ text: text.slice(0, 200) });
    if (out.length >= 10) break;
  }
  return out;
}

// TikTok activity (the inbox panel on the Messages page).
function readTikTokNotifs() {
  const list = document.querySelector('[data-e2e="inbox-list"]');
  if (!list) return [];
  const skip = /^(new|earlier|today|yesterday|this week|this month|previous|all activity|likes|comments|mentions and tags|followers|system notifications)$/i;
  const out = [], seen = new Set();
  for (let l of (list.innerText || '').split('\n').map((x) => x.trim()).filter(Boolean)) {
    l = l.replace(/^(new|earlier|today|yesterday)\s*(?=[A-Z])/, '').replace(/^system notifications\s*/i, '');   // headings can run into the text
    if (skip.test(l) || l.length < 12 || seen.has(l)) continue;
    seen.add(l);
    out.push({ text: l.slice(0, 200) });
    if (out.length >= 10) break;
  }
  return out;
}

// YouTube bell dropdown (opened by refresh()).
function readYouTubeNotifs() {
  const out = [], seen = new Set();
  for (const n of document.querySelectorAll('ytd-notification-renderer')) {
    const lines = (n.innerText || '').split('\n').map((l) => l.trim()).filter(Boolean);
    const time = lines.find((l) => /\bago$/i.test(l)) || '';
    const text = lines.filter((l) => l !== time).join(' ').replace(/\s+/g, ' ').trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push({ text: text.slice(0, 200), time });
    if (out.length >= 10) break;
  }
  return out;
}

/** Live read of the social notifications pages. Returns { ok, apps:[{ id, name, signedIn, open, items }] }. */
export async function readNotifications({ open = [], watch = false, transient = false } = {}) {
  let targets;
  try { targets = await listPageTargets(); } catch { return { ok: false, reason: 'posting-chrome-closed', apps: [] }; }
  let opened = false;
  for (const id of open) {
    const app = NOTIF_APPS[id]; if (!app?.url) continue;
    if (targets.some((t) => t.url.includes(app.host))) continue;
    if (targets.some((t) => t.id === notifOpened.get(id))) continue;   // ours, still loading
    try { const tid = await openOwn(app.url); notifOpened.set(id, tid); justOpened.add(tid); opened = true; } catch { /* */ }
  }
  if (opened) { await new Promise((r) => setTimeout(r, 5000)); targets = await listPageTargets().catch(() => targets); }
  const apps = [];
  for (const [id, app] of Object.entries(NOTIF_APPS)) {
    const t = targets.find((x) => x.url.includes(app.host)) || targets.find((x) => x.id === notifOpened.get(id));
    let signedIn = false, items = [], badge = null;
    if (t) {
      const ws = t.webSocketDebuggerUrl;
      const freshN = justOpened.has(t.id);
      if (!transient) touchTab(t.id); else releaseTab(t.id, freshN);
      if (freshN) { justOpened.delete(t.id); await new Promise((r) => setTimeout(r, 4000)); }   // let a fresh page fill in
      const st = await evalOnTarget(ws, pageState).catch(() => null);
      signedIn = signedInFrom(app, st);
      if (signedIn && watch && open.includes(id)) {
        // Only pull a fresh list when something changed (badge went up) -- never a blind reload.
        if (app.badge) badge = await evalOnTarget(ws, app.badge).catch(() => null);
        const prev = lastBadge.get(id);
        let refreshed = false;
        if (app.refresh && badge != null && (prev == null || badge > prev)) {
          await evalOnTarget(ws, app.refresh).catch(() => {});
          await new Promise((r) => setTimeout(r, 3000));
          refreshed = true;
        } else if (app.slowReloadMin && ownTabs.has(t.id) === false && Date.now() - (lastReload.get(id) || 0) > app.slowReloadMin * 60_000) {
          if (lastReload.has(id)) {
            await evalOnTarget(ws, () => { location.reload(); return 1; }).catch(() => {});
            await new Promise((r) => setTimeout(r, 6000));
          }
          lastReload.set(id, Date.now());
        }
        if (badge != null) lastBadge.set(id, badge);
        if (app.read) items = (await evalOnTarget(ws, app.read).catch(() => [])) || [];
        if (refreshed && app.after) await evalOnTarget(ws, app.after).catch(() => {});
      } else if (signedIn && app.read) items = (await evalOnTarget(ws, app.read).catch(() => [])) || [];
    }
    apps.push({ id, name: app.name, signedIn, hasReader: !!app.read, open: !!t, badge, items });
  }
  return { ok: true, apps };
}
const notifOpened = new Map();   // notif app -> targetId we opened
const lastBadge = new Map();     // notif app -> last unread count seen
const lastReload = new Map();    // notif app -> last quiet reload (sites with no badge)

const seenN = new Map();      // key -> ms (notification dedup)
const primedN = new Set();    // notif app ids whose backlog has been learned
let notifTimer = null;

export async function notifyOnce({ log = () => {} } = {}) {
  const biz = await db.businesses.findOne({}).catch(() => null);
  if (!biz) return;
  const s = await getSettings(biz._id);
  const onApps = new Set(Object.entries(s.notify || {}).filter(([, a]) => a?.forward).map(([id]) => id).filter((id) => NOTIF_APPS[id]));
  for (const id of [...primedN]) if (!onApps.has(id)) primedN.delete(id);   // turned off -> re-learn when turned back on
  if (!s.forwardPhone || !onApps.size) return;
  const res = await readNotifications({ open: [...onApps], watch: true, transient: !checkPlan(s).always });
  if (!res.ok) return;
  const now = Date.now();
  for (const [k, t] of seenN) if (now - t > SEEN_TTL) seenN.delete(k);
  for (const app of res.apps) {
    if (!onApps.has(app.id)) continue;
    const learning = !primedN.has(app.id);   // first sweep: learn the backlog, don't blast it
    for (const n of app.items) {
      if (!n.text) continue;
      const key = `${app.id}|${n.text}`;
      if (seenN.has(key)) continue;
      seenN.set(key, now);
      if (learning) continue;
      await queueText(s.forwardPhone, `New ${app.name} notification: ${n.text}`.slice(0, 300));
      log(`forwarded ${app.name} notification`);
    }
    primedN.add(app.id);
  }
}

export function startNotificationForwarding(everyMs = Number(process.env.NOTIF_FORWARD_MS) || 120_000, { log = () => {} } = {}) {
  if (notifTimer) return;
  let last = 0;
  const tick = async () => {
    const biz = await db.businesses?.findOne({}).catch(() => null);
    const plan = checkPlan(biz ? await getSettings(biz._id).catch(() => null) : null);
    const every = process.env.NOTIF_FORWARD_MS ? Number(process.env.NOTIF_FORWARD_MS) : plan.notifMs;
    if (Date.now() - last < every) return;
    last = Date.now();
    await notifyOnce({ log });
  };
  notifTimer = setInterval(() => tick().catch(() => {}), 30_000);
  if (notifTimer.unref) notifTimer.unref();
  setTimeout(() => tick().catch(() => {}), 25_000);
}


// ---- In-app conversations (the "Messages" tab): read a whole thread and answer it from the app ----
// In-page readers return the last messages in the open conversation, oldest first: [{ you, text }].
// Each one was built against the live site (2026-11-21).
const THREAD_READERS = {
  // Facebook labels every message for screen readers: "Message sent 2:02 PM by Gus: text".
  messenger: () => {
    const out = [], seen = new Set();
    const w = document.createTreeWalker(document.querySelector('[role="main"]') || document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (!/^\s*Message sent\b/.test(n.textContent)) continue;
      let el = n.parentElement;
      for (let i = 0; i < 4 && el; i++, el = el.parentElement) {
        const t = (el.innerText || '').replace(/\s+/g, ' ').replace(/^Enter,\s*/, '');
        const m = t.match(/^Message sent (.+?) by (.+?)\s*:\s([\s\S]*)$/);
        if (m) { if (!seen.has(el)) { seen.add(el); out.push({ you: m[2].trim() === 'You', text: m[3].trim(), time: m[1] }); } break; }
      }
    }
    return out.slice(-40);
  },
  // X Chat: [data-testid^=message-text-] inside the shadow root; left half = them, right = you.
  xdm: () => {
    const root = document.querySelector('[data-testid="xchatEmbedRoute"]')?.shadowRoot || document;
    const panel = root.querySelector('[data-testid="dm-conversation-panel"]');
    if (!panel) return [];
    const pb = panel.getBoundingClientRect(), mid = pb.left + pb.width / 2;
    return [...panel.querySelectorAll('[data-testid^="message-text-"]')].map((e) => {
      const r = e.getBoundingClientRect();
      return { you: r.left + r.width / 2 > mid, text: (e.innerText || '').trim() };
    }).filter((m) => m.text).slice(-40);
  },
  tiktokdm: () => {
    const panel = document.querySelector('[data-e2e="dm-new-chatbox"]') || document.body;
    const pb = panel.getBoundingClientRect(), mid = pb.left + pb.width / 2;
    return [...panel.querySelectorAll('[data-e2e="dm-new-message-text"]')].map((e) => {
      const r = e.getBoundingClientRect();
      return { you: r.left + r.width / 2 > mid, text: (e.innerText || '').trim() };
    }).filter((m) => m.text).slice(-40);
  },
  // LinkedIn: everything is left-aligned; each group has a sender name. Not the other person = you.
  linkedindm: (partner) => {
    const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const out = []; let who = '';
    for (const e of document.querySelectorAll('[class*="msg-s-message-group__profile-link"], [class*="msg-s-message-group__name"], p.msg-s-event-listitem__body')) {
      if (e.matches('p.msg-s-event-listitem__body')) { const t = (e.innerText || '').trim(); if (t) out.push({ you: !!who && norm(who) !== norm(partner), text: t }); }
      else who = (e.innerText || '').trim();
    }
    return out.slice(-40);
  },
  // Instagram: innermost dir=auto bubbles in the thread; left half = them, right = you.
  igdm: () => {
    const main = document.querySelector('[role="main"]') || document.body;
    const mb = main.getBoundingClientRect(), mid = mb.left + mb.width / 2;
    const out = [];
    for (const d of main.querySelectorAll('div[dir="auto"]')) {
      const t = (d.innerText || '').trim();
      if (!t || d.querySelector('div[dir="auto"]')) continue;
      if (d.closest('[contenteditable], textarea, [role="textbox"]')) continue;
      const r = d.getBoundingClientRect();
      if (!r.width) continue;
      out.push({ you: r.left + r.width / 2 > mid, text: t.slice(0, 1000) });
    }
    return out.slice(-40);
  },
};
export const CHAT_APPS = Object.keys(THREAD_READERS);   // apps you can read + answer in the app

// Keep a conversation's window open for a couple of minutes so reading/answering again is instant.
const sessions = new Map();   // 'app|name' -> { id, ws, to, at }
const sessKey = (appId, from) => `${appId}|${String(from || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;
let sessionLock = Promise.resolve();   // one window-opening at a time (they fight over focus otherwise)
async function session(appId, from) {
  const key = sessKey(appId, from);
  const s = sessions.get(key);
  if (s) {
    const t = (await listPageTargets().catch(() => [])).find((x) => x.id === s.id);
    if (t) { s.at = Date.now(); s.ws = t.webSocketDebuggerUrl; return { ok: true, ...s }; }
    sessions.delete(key);
  }
  const run = sessionLock.then(async () => {
    let o;
    if (appId === 'igdm') {
      const r = await openInstagramThread(from);
      o = r.thread ? { id: r.id, ok: true, to: from, ws: r.thread.webSocketDebuggerUrl } : { id: r.id, ok: false, reason: `couldn't find a conversation with ${from}` };
    } else o = await openThread(appId, from);
    if (!o.ok) { if (o.id) await closeTarget(o.id); return o; }
    const ss = { id: o.id, ws: o.ws, to: o.to, at: Date.now(), shared: !!o.shared };
    sessions.set(key, ss);
    return { ok: true, ...ss };
  });
  sessionLock = run.catch(() => {});
  return run;
}
const reaper = setInterval(() => {
  for (const [k, s] of sessions) if (Date.now() - s.at > 120_000) { sessions.delete(k); if (!s.shared) closeTarget(s.id).catch(() => {}); }
}, 20_000);
if (reaper.unref) reaper.unref();

const runReader = (appId, ws, partner) => evalOnTarget(ws, new Function(`return (${THREAD_READERS[appId].toString()})(${JSON.stringify(partner || '')});`), { timeoutMs: 15_000 });

/** Read a conversation: { ok, to, messages:[{ you, text }] }. */
export async function readThread(appId, from) {
  if (!THREAD_READERS[appId]) return { ok: false, reason: 'reading conversations is not set up for that app' };
  try {
    const s = await session(appId, from);
    if (!s.ok) return { ok: false, reason: s.reason };
    const messages = (await runReader(appId, s.ws, s.to).catch(() => null)) || [];
    return { ok: true, to: s.to, messages };
  } catch (e) { return { ok: false, reason: e.message }; }
}

/** Send from the app: types into the conversation, confirms, and returns the fresh thread. */
export async function sendInThread(appId, from, text) {
  if (!THREAD_READERS[appId]) return { ok: false, reason: 'answering is not set up for that app' };
  try {
    const s = await session(appId, from);
    if (!s.ok) return { ok: false, reason: s.reason };
    const r = await sendOn(appId, s.ws, s.to, text);
    await new Promise((res) => setTimeout(res, 800));
    const messages = (await runReader(appId, s.ws, s.to).catch(() => null)) || [];
    return { ...r, to: s.to, messages };
  } catch (e) { return { ok: false, reason: e.message }; }
}
