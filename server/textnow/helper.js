// The TextNow text helper, built into the app (Node) so it runs on Windows/Mac/Linux with nothing else
// installed. It watches the TextNow page in the AI browser, hands new texts to the app, and types the
// app's replies back into TextNow. Same page code and rules as the original Python helper
// (~/.local/share/textnow-app/textnow_watcher.py), minus phone calls.
//
// It never solves CAPTCHAs: when TextNow asks "verify you are a human", it pauses sending, holds the
// texts, brings TextNow to the front, and resends once a person has done the check.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { listPageTargets, showTarget } from '../agent/cdp.js';
import { DATA_DIR } from '../config.js';
import * as JS from './page-js.js';

const POLL_MS = 1500;
const CLOCK_RE = /^\d{1,2}:\d{2}\s?[AP]M$/i;   // brand-new messages always show a clock time
const PICTURE_PREVIEW_RE = /^\s*$|^\W*(image|photo|picture|pic|mms|attachment|gif|sent (an? )?(image|photo|picture|attachment))\b/i;
const COMMAND_RE = /^\s*(morgan|reply|message)\b/i;
const IGNORE_SENDERS = new Set(['textnow']);
const MAX_PER_HOUR = 30, MAX_PER_2MIN = 6;
const PIC_WAIT_MS = 2500;                      // let an attached video/picture finish arriving
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- one live connection to the TextNow tab
class Tab {
  constructor(target) { this.target = target; this.id = 0; this.pend = new Map(); this.ready = this.open(); }
  open() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.target.webSocketDebuggerUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = () => reject(new Error('could not connect to TextNow'));
      this.ws.onclose = () => { this.closed = true; for (const { rej } of this.pend.values()) rej(new Error('closed')); this.pend.clear(); };
      this.ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.id && this.pend.has(m.id)) { const { res, rej } = this.pend.get(m.id); this.pend.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
      };
    });
  }
  send(method, params = {}, timeoutMs = 15_000) {
    return new Promise((res, rej) => {
      if (this.closed) return rej(new Error('closed'));
      const id = ++this.id;
      const t = setTimeout(() => { this.pend.delete(id); rej(new Error(`${method} timed out`)); }, timeoutMs);
      this.pend.set(id, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  /** Run page code `fn` (source of a function) with an optional argument; returns its value. */
  async run(fn, arg) {
    const expression = `(${fn})(${arg === undefined ? '' : JSON.stringify(arg)})`;
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r?.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] || 'page error');
    return r?.result?.value;
  }
  async key(key, code, vk) {
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, ...(key === 'Enter' ? { text: '\r' } : {}) });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  }
  close() { try { this.ws.close(); } catch { /* */ } }
}

// ---------------------------------------------------------------- what's new between two readings
function detectNewTexts(prev, snap, known) {
  const events = [], handled = new Set();
  const pt = prev.thread, nt = snap.thread;
  if (pt && nt && pt.with === nt.with && nt.messages.length > pt.messages.length) {
    const key = (m) => `${(m.text || '').trim()}|${m.time}|${m.dir}`;
    const pm = pt.messages, nm = nt.messages;
    let start = null;
    if (pm.length) { const last = key(pm[pm.length - 1]); for (let j = nm.length - 1; j >= 0; j--) if (key(nm[j]) === last) { start = j + 1; break; } }
    let fresh = start != null ? nm.slice(start) : [];
    if (start == null || fresh.length > 4) fresh = [];   // a redraw, not new texts
    else handled.add(nt.with);
    for (const m of fresh) {
      if (m.dir === 'out') continue;
      events.push({ from: nt.with, text: m.text, msg_time: m.time, dir: m.dir, source: 'open_conversation', images: m.imgs || 0, maybe_image: !(m.text || '').trim() });
    }
  }
  for (const c of snap.convos || []) {
    const before = known.get(c.sender);
    known.set(c.sender, `${c.preview}|${c.time}`);
    if (handled.has(c.sender) || !CLOCK_RE.test(c.time || '')) continue;
    if (before !== `${c.preview}|${c.time}`) events.push({ from: c.sender, text: c.preview, msg_time: c.time, dir: 'unknown', source: 'conversation_list', maybe_image: PICTURE_PREVIEW_RE.test(c.preview || '') });
  }
  return events;
}

const sniffType = (buf, ctype) => {
  if (ctype && ctype !== 'application/octet-stream') return ctype;
  const h = buf.subarray(0, 12);
  if (h[0] === 0xff && h[1] === 0xd8) return 'image/jpeg';
  if (h[0] === 0x89 && h[1] === 0x50) return 'image/png';
  if (h.toString('latin1', 4, 8) === 'ftyp') return 'video/mp4';
  if (h.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
  return ctype || 'application/octet-stream';
};
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/3gpp': '3gp' };

// ---------------------------------------------------------------- the helper
export function startTextHelper({ handleText, takePending, state, log = console.log }) {
  let tab = null, prev = null, lastUnread = null, stopped = false;
  const known = new Map(), reported = new Map(), recentSent = [], replyTimes = new Map(), commandSeen = new Map();
  const queue = [];     // [{ to, text }] waiting to be typed
  const held = [];      // held while TextNow wants a CAPTCHA
  const pending = new Map();   // who -> { t, text } a command waiting for its attachment
  let captcha = false, nagged = 0;

  const squash = (x) => String(x || '').replace(/\s+/g, ' ').trim();
  const isOwnEcho = (text) => {
    const t = squash(text), tt = t.replace(/[ .…]+$/, ''), now = Date.now();
    return recentSent.some(([s, at]) => now - at < 300_000 && (s === t || (tt.length >= 3 && s.startsWith(tt)) || (s.length >= 8 && t.includes(s))));
  };
  const allowReply = (who) => {
    const now = Date.now(), q = (replyTimes.get(who) || []).filter((t) => now - t < 3600_000);
    replyTimes.set(who, q);
    if (q.length >= MAX_PER_HOUR || q.filter((t) => now - t < 120_000).length >= MAX_PER_2MIN) return false;
    q.push(now); return true;
  };
  const send = (to, text) => { if (to && text) queue.push({ to, text }); };

  async function setCaptcha(on) {
    if (on && !captcha) {
      captcha = true; nagged = Date.now();
      log('TextNow wants a CAPTCHA -- pausing texts until a person does it (never solved automatically)');
      state.captcha = true; state.since = new Date().toISOString(); state.held = held.length;
      if (tab) showTarget(tab.target.id).catch(() => {});
    } else if (on && Date.now() - nagged > 300_000) {
      nagged = Date.now(); if (tab) showTarget(tab.target.id).catch(() => {});
    } else if (!on && captcha) {
      captcha = false;
      log(`CAPTCHA done -- texting resumed, resending ${held.length} held text(s)`);
      queue.unshift(...held.splice(0));
      state.captcha = false; state.since = null; state.held = 0;
    }
  }

  // Download the newest attachment in the conversation with `who` (the video/picture sent with a command).
  async function grabAttachment(who) {
    const st = await tab.run(JS.OPEN_CONVO_JS, who);
    if (st === 'clicked') { for (let i = 0; i < 16 && !(await tab.run(JS.HEADING_IS_JS, who)); i++) await sleep(500); await sleep(1000); }
    else if (st !== 'open') return null;
    let res = {};
    for (let i = 0; i < 3 && !res?.src; i++) { res = await tab.run(JS.LATEST_ATTACHMENT_JS); if (!res?.src) await sleep(1000); }
    if (!res?.src) { log(`no attachment found for ${who}`); return null; }
    let url = res.src.startsWith('data:') ? res.src : await tab.run(JS.PAGE_FETCH_JS, res.src);
    if (!url) { log(`couldn't download the attachment from ${who}`); return null; }
    const [head, b64] = url.split(',', 2);
    const buf = Buffer.from(b64 || '', 'base64');
    const type = sniffType(buf, head.slice(5).split(';')[0]);
    const dir = join(DATA_DIR, 'textnow-files');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}.${EXT[type] || 'bin'}`);
    writeFileSync(file, buf);
    log(`${type} from ${who} (${Math.round(buf.length / 1024)} KB) saved to ${file}`);
    return { file, video: type.startsWith('video/'), image: type.startsWith('image/') };
  }

  async function askApp(who, text, att) {
    try {
      const r = await handleText({ from: who, text, imagePath: att?.image ? att.file : undefined, videoPath: att?.video ? att.file : undefined });
      const reply = String(r?.reply || '').trim();
      log(`app replied to ${who}: ${JSON.stringify(reply.slice(0, 80))}`);
      if (reply) send(who, reply);
    } catch (e) { log(`app error for ${who}: ${e.message}`); }
  }

  function onText(ev) {
    const who = String(ev.from || '').trim(), text = String(ev.text || '').trim();
    const picture = (ev.images || 0) > 0 || ev.maybe_image;
    if (!who || (!text && !picture) || ev.dir === 'out' || IGNORE_SENDERS.has(who.toLowerCase())) return;
    if (text && isOwnEcho(text)) return;
    if (/^not sent\b/i.test(text)) return;   // one of OUR texts that failed (e.g. CAPTCHA)
    if (!allowReply(who)) { log(`rate limit: not replying to ${who}`); return; }
    if (COMMAND_RE.test(text)) {
      const key = `${who}|${squash(text).toLowerCase()}`, now = Date.now();
      for (const [k, t] of commandSeen) if (now - t > 900_000) commandSeen.delete(k);
      if (now - (commandSeen.get(key) || 0) < 900_000) { log(`ignoring repeat command from ${who}: ${text}`); return; }
      commandSeen.set(key, now);
      pending.set(who, { t: now, text });   // wait a moment for the video/picture sent with it
      log(`command from ${who}: ${JSON.stringify(text)}`);
      return;
    }
    if (picture && (!text || PICTURE_PREVIEW_RE.test(text))) return;   // a bare attachment: picked up with the next command
    askApp(who, text, null);
  }

  // No conversation with this number yet: start one with TextNow's "new text" button, then send.
  async function sendNewConversation(to, text) {
    const digits = String(to).replace(/\D/g, '').slice(-10);
    if (digits.length < 10) throw new Error(`conversation with ${to} not found (and it isn't a phone number to start one with)`);
    if (!(await tab.run(JS.NEW_CONVO_OPEN_JS))) throw new Error("couldn't open TextNow's new-text form");
    let ready = false;
    for (let i = 0; i < 12 && !ready; i++) { await sleep(300); ready = await tab.run(JS.NEW_CONVO_READY_JS); }
    if (!ready) throw new Error("TextNow's new-text form didn't open");
    // Drop any recipients left over from an earlier draft, so the text goes to this number only.
    for (let i = 0; i < 8 && (await tab.run(JS.RECIPIENTS_JS)).length; i++) { await tab.run(JS.REMOVE_RECIPIENT_JS); await sleep(300); }
    if ((await tab.run(JS.RECIPIENTS_JS)).length) throw new Error("couldn't clear the old recipients");
    await tab.run(JS.FOCUS_RECIPIENT_JS);
    await tab.send('Input.insertText', { text: digits });
    await sleep(300);
    await tab.key('Enter', 'Enter', 13);
    let chips = [];
    for (let i = 0; i < 8; i++) { await sleep(300); chips = await tab.run(JS.RECIPIENTS_JS); if (chips.length) break; }
    const onlyThem = () => chips.length === 1 && String(chips[0]).replace(/\D/g, '').slice(-10) === digits;
    if (!onlyThem()) throw new Error(`the new text's recipient isn't just ${to} (${chips.join(', ') || 'none'})`);
    for (let i = 0; i < 4; i++) { const r = await tab.run(JS.CLOSE_POPUPS_JS); if (r === 'clear') break; await sleep(400); }
    if (!(await tab.run(JS.FOCUS_MESSAGE_BOX_JS))) throw new Error('no message box');
    await tab.send('Input.insertText', { text });
    await sleep(200);
    chips = await tab.run(JS.RECIPIENTS_JS);
    if (!onlyThem()) throw new Error('the recipient changed while typing');
    const nsBefore = await tab.run(JS.NOT_SENT_COUNT_JS);
    await tab.key('Enter', 'Enter', 13);
    // From here the text may have gone out, so never retry it (that could send it twice).
    const snippet = squash(text).slice(0, 40);
    let landed = false;
    for (let i = 0; i < 20 && !landed; i++) { await sleep(500); landed = (await tab.run(JS.HEADING_IS_JS, to)) && (await tab.run(JS.SENT_COUNT_JS, snippet)) > 0; }
    if (!landed) { const e = new Error("couldn't confirm the first text to this number went out -- check TextNow"); e.noRetry = true; throw e; }
    for (let i = 0; i < 6; i++) { await sleep(500); if ((await tab.run(JS.NOT_SENT_COUNT_JS)) > nsBefore) return 'not-sent'; }
    log(`started a new conversation with ${to}`);
    return 'sent';
  }

  async function sendText(to, text) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const st = await tab.run(JS.OPEN_CONVO_JS, to);
        if (st === 'not-found') return await sendNewConversation(to, text);
        if (st === 'no-list') throw new Error(`conversation with ${to} not found`);
        if (st === 'clicked') { let ok = false; for (let i = 0; i < 16 && !ok; i++) { ok = await tab.run(JS.HEADING_IS_JS, to); if (!ok) await sleep(500); } }
        for (let i = 0; i < 4; i++) { const r = await tab.run(JS.CLOSE_POPUPS_JS); if (r === 'clear') break; if (!String(r).startsWith('closed')) await tab.key('Escape', 'Escape', 27); await sleep(600); }
        const snippet = squash(text).slice(0, 40);
        const had = await tab.run(JS.SENT_COUNT_JS, snippet), nsBefore = await tab.run(JS.NOT_SENT_COUNT_JS);
        const focused = await tab.run(`() => { const b = document.querySelector('textarea[placeholder="Type a message..."], [aria-label="Type a message..."], [placeholder="Type a message..."], textarea'); if (!b) return false; b.focus(); if (b.value) { const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(b, ''); b.dispatchEvent(new Event('input', { bubbles: true })); } return true; }`);
        if (!focused) throw new Error('no message box');
        await tab.send('Input.insertText', { text });
        await sleep(200);
        if (!(await tab.run(JS.HEADING_IS_JS, to))) throw new Error('the open conversation changed while typing');
        await tab.key('Enter', 'Enter', 13);
        let landed = false;
        for (let i = 0; i < 10 && !landed; i++) { await sleep(500); landed = (await tab.run(JS.SENT_COUNT_JS, snippet)) > had; }
        if (!landed) throw new Error('the text never showed up in the conversation');
        for (let i = 0; i < 6; i++) { await sleep(500); if ((await tab.run(JS.NOT_SENT_COUNT_JS)) > nsBefore) return 'not-sent'; }
        return 'sent';
      } catch (e) {
        if (attempt === 3 || e.noRetry) throw e;
        log(`send to ${to} failed (try ${attempt}/3): ${e.message}; retrying`);
        await sleep(1000);
      }
    }
  }

  async function flush() {
    // commands whose attachment has had time to arrive
    for (const [who, p] of [...pending]) {
      if (Date.now() - p.t < PIC_WAIT_MS) continue;
      pending.delete(who);
      const att = /^\s*morgan\b/i.test(p.text) ? await grabAttachment(who).catch((e) => { log(`couldn't grab the attachment from ${who}: ${e.message}`); return null; }) : null;
      askApp(who, p.text, att);
    }
    while (queue.length) {
      const item = queue.shift();
      if (captcha) { held.push(item); state.held = held.length; log(`holding text to ${item.to} until the CAPTCHA is done (${held.length} held)`); continue; }
      recentSent.push([squash(item.text), Date.now()]); if (recentSent.length > 50) recentSent.shift();
      try {
        const r = await sendText(item.to, item.text);
        if (r === 'not-sent') { held.push(item); state.held = held.length; log(`TextNow refused the text to ${item.to} (Not sent) -- holding it`); await setCaptcha(true); }
        else log(`sent to ${item.to}: ${JSON.stringify(item.text.slice(0, 60))}`);
      } catch (e) { log(`couldn't send to ${item.to}: ${e.message}`); }
    }
  }

  async function tick() {
    const target = (await listPageTargets().catch(() => [])).find((t) => t.url.includes('textnow.com'));
    if (!target) { if (tab) { tab.close(); tab = null; prev = null; } return; }
    if (!tab || tab.closed || tab.target.id !== target.id) {
      tab?.close(); tab = new Tab(target); await tab.ready; prev = null;
      log('connected to TextNow');
    }
    state.lastPoll = Date.now();   // the helper is alive (Phone setup shows it green)
    await setCaptcha(!!(await tab.run(JS.CAPTCHA_JS).catch(() => false)));
    const title = await tab.run('() => document.title').catch(() => '');
    const unread = Number((String(title).match(/^\s*\((\d+)\)/) || [])[1] || 0);
    const snap = await tab.run(JS.READ_PAGE_JS);
    if (snap?.convos?.length) {
      if (snap.thread && !snap.thread.with) snap.thread = null;
      if (!prev) {
        known.clear(); for (const c of snap.convos) known.set(c.sender, `${c.preview}|${c.time}`);
        log(`watching TextNow (${unread} unread, ${snap.convos.length} conversations)`);
      } else {
        let found = detectNewTexts(prev, snap, known);
        if (!found.length && lastUnread != null && unread > lastUnread) {
          const top = snap.convos[0] || {};
          found = [{ from: top.sender || '', text: top.preview || '', msg_time: top.time || '', dir: 'unknown', source: 'unread_count' }];
        }
        const now = Date.now();
        for (const [k, t] of reported) if (now - t > 900_000) reported.delete(k);
        for (const ev of found) {
          if (isOwnEcho(ev.text)) continue;
          const key = `${ev.from}|${ev.text}|${ev.msg_time}`;
          if (ev.source !== 'open_conversation' && reported.has(key)) continue;
          reported.set(key, now);
          onText(ev);
        }
      }
      prev = snap; lastUnread = unread;
    }
    await flush();
  }

  (async () => {
    log('text helper started (built in)');
    let lastOutbox = 0;
    while (!stopped) {
      try {
        if (Date.now() - lastOutbox > 5000) {   // texts the app wants sent ("Done", forwards, ...)
          lastOutbox = Date.now();
          for (const m of (await takePending(10).catch(() => [])) || []) send(String(m.to || '').trim(), String(m.text || '').trim());
        }
        await tick();
      } catch (e) {
        log(`text helper: ${e.message}`);
        tab?.close(); tab = null; prev = null;
        await sleep(3000);
      }
      await sleep(POLL_MS);
    }
  })();
  return { stop: () => { stopped = true; tab?.close(); }, send };
}
