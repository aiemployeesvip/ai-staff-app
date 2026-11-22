// RECORDER: watch a person post by hand in the posting Chrome, and turn it into a recipe.
//
//   node server/agent/recorder.js <site> [caption]
//     e.g. node server/agent/recorder.js instagram "testing our app"
//   Stops when DATA_DIR/recordings/STOP-<site> appears (or Ctrl+C), then saves:
//     DATA_DIR/recordings/<site>-<time>.jsonl  -- every raw event
//     DATA_DIR/recipes/<site>.json             -- the cleaned-up recipe the replayer runs
//
// Recorded per action: what you did (click / type / upload / Enter), the element's role, name, a
// stable selector when there is one, and where it was on the page. Your caption becomes $CAPTION and
// your file becomes $MEDIA, so the recipe works for any post. Success messages that appear after your
// last action (e.g. "Your post has been shared") become the replay's success check.
import { appendFileSync, existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATA_DIR } from '../config.js';
import { connect } from './browser.js';

export const REC_DIR = join(DATA_DIR, 'recordings');
import { RECIPE_DIR } from '../config.js';
export { RECIPE_DIR };
const IGNORE_URL = /textnow\.com|^about:|^chrome/i;

// Runs inside every page of the posting Chrome.
function recorderInPage() {
  if (window.__aiRecOn) return;
  window.__aiRecOn = true;
  const send = (ev) => { try { window.__aiRec(JSON.stringify({ ...ev, url: location.href, t: Date.now() })); } catch { /* */ } };
  const INTER = 'a[href],button,input,textarea,select,summary,label,[role=button],[role=link],[role=menuitem],[role=tab],[role=checkbox],[role=radio],[role=option],[role=switch],[role=textbox],[role=combobox],[contenteditable=""],[contenteditable=true],tp-yt-paper-radio-button,ytcp-button';
  const pick = (e) => {
    const path = e.composedPath().filter((n) => n instanceof Element);
    return path.find((n) => n.matches?.(INTER)) || path[0] || null;
  };
  const roleOf = (el) => {
    const r = el.getAttribute('role'); if (r) return r;
    const t = el.tagName.toLowerCase();
    if (t === 'a') return 'link';
    if (t === 'button' || t === 'summary' || t === 'ytcp-button') return 'button';
    if (t === 'tp-yt-paper-radio-button') return 'radio';
    if (t === 'textarea') return 'textbox';
    if (t === 'select') return 'combobox';
    if (t === 'input') { const ty = (el.type || 'text').toLowerCase(); if (['button', 'submit', 'reset', 'image'].includes(ty)) return 'button'; if (['checkbox', 'radio', 'file'].includes(ty)) return ty; if (ty === 'search') return 'searchbox'; return 'textbox'; }
    if (el.isContentEditable) return 'textbox';
    return 'clickable';
  };
  const nameOf = (el) => {
    let n = el.getAttribute('aria-label') || '';
    if (!n && el.tagName !== 'TEXTAREA' && !el.isContentEditable) n = el.innerText || '';
    if (!n) n = el.getAttribute('placeholder') || el.getAttribute('aria-placeholder') || el.getAttribute('title') || el.getAttribute('alt') || '';
    if (!n) { const img = el.querySelector?.('img[alt], svg[aria-label]'); if (img) n = img.getAttribute('alt') || img.getAttribute('aria-label') || ''; }
    return n.replace(/\s+/g, ' ').trim().slice(0, 70);
  };
  const esc = (s) => s.replace(/"/g, '\\"');
  const selOf = (el) => {
    const tag = el.tagName.toLowerCase();
    if (el.getAttribute('data-testid')) return `[data-testid="${esc(el.getAttribute('data-testid'))}"]`;
    if (el.getAttribute('data-e2e')) return `[data-e2e="${esc(el.getAttribute('data-e2e'))}"]`;
    if (el.id && !/\d{4,}|:|^_/.test(el.id)) return `${tag}#${CSS.escape(el.id)}`;
    if (el.getAttribute('aria-label')) return `${tag}[aria-label="${esc(el.getAttribute('aria-label'))}"]`;
    if (el.getAttribute('name')) return `${tag}[name="${esc(el.getAttribute('name'))}"]`;
    return null;
  };
  const desc = (el) => { const r = el.getBoundingClientRect(); return { role: roleOf(el), name: nameOf(el), sel: selOf(el), tag: el.tagName.toLowerCase(), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; };

  addEventListener('click', (e) => { if (e.detail === 0) return; const el = pick(e); if (el && !el.matches('input[type=file]')) send({ act: 'click', ...desc(el) }); }, true);

  let typeEl = null, typeTimer = null;
  const flushType = () => {
    if (!typeEl) return;
    const el = typeEl; typeEl = null;
    send({ act: 'type', text: String(el.value ?? el.innerText ?? '').trim(), ...desc(el) });
  };
  addEventListener('input', (e) => {
    const el = pick(e);
    if (!el || el.matches('input[type=file]')) return;
    if (typeEl && typeEl !== el) flushType();
    typeEl = el; clearTimeout(typeTimer); typeTimer = setTimeout(flushType, 900);
  }, true);
  addEventListener('change', (e) => {
    const el = e.composedPath()[0];
    if (!el?.matches?.('input[type=file]')) return;
    const accept = el.getAttribute('accept') || '';
    send({ act: 'upload', files: [...(el.files || [])].map((f) => f.name), accept, sel: selOf(el) || (accept ? `input[type="file"][accept="${esc(accept)}"]` : 'input[type="file"]') });
  }, true);
  addEventListener('keydown', (e) => {
    const el = e.composedPath()[0];
    // Enter only counts in single-line fields (in a caption box it's just a new line).
    if (e.key === 'Enter' && el?.tagName === 'INPUT') { flushType(); send({ act: 'key', key: 'Enter' }); }
  }, true);

  // Success messages that pop up (toasts, dialogs): the replay waits for these.
  const SIG = /(has been shared|post was sent|reel has been shared|been posted|video published|is being uploaded|uploaded to tiktok|processing will begin|post shared|your post)/i;
  new MutationObserver((ms) => {
    for (const m of ms) for (const n of m.addedNodes) {
      const t = (n.innerText || n.textContent || '').replace(/\s+/g, ' ').trim();
      if (t && t.length < 160 && SIG.test(t)) send({ act: 'signal', text: t.slice(0, 120) });
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
}

const near = (a, b) => a && b && Math.abs((a.x ?? 0) - (b.x ?? 0)) < 40 && Math.abs((a.y ?? 0) - (b.y ?? 0)) < 40;
const same = (a, b) => a && b && ((a.sel && a.sel === b.sel) || (a.role === b.role && a.name === b.name && near(a, b)));

// Raw events -> recipe.
export function buildRecipe(site, events, { caption = '' } = {}) {
  const ev = events.filter((e) => !IGNORE_URL.test(e.url || '')).sort((a, b) => a.t - b.t);
  let acts = ev.filter((e) => ['click', 'type', 'upload', 'key'].includes(e.act));
  // merge typing: consecutive type events that build on each other (same box, or the site swapped the
  // box mid-typing) become one -- the first box, with the final text
  const merged = [];
  for (const e of acts) {
    const prev = merged[merged.length - 1];
    if (e.act === 'type' && prev?.act === 'type' && (same(prev, e) || (e.text || '').startsWith(prev.text || '\u0000'))) {
      merged[merged.length - 1] = { ...prev, text: e.text, t: e.t };
    } else merged.push(e);
  }
  acts = merged;
  // drop the click that opened the file picker (replay sets the file directly), and a click into a box
  // right before typing into that same box (typing clicks it anyway)
  acts = acts.filter((e, i) => {
    const next = acts[i + 1];
    if (e.act === 'click' && next?.act === 'upload' && next.t - e.t < 30_000) return false;
    if (e.act === 'click' && next?.act === 'type' && same(e, next)) return false;
    return true;
  });
  const lastT = acts.length ? acts[acts.length - 1].t : 0;
  const success = [...new Set(ev.filter((e) => e.act === 'signal' && e.t >= lastT - 2000).map((e) => e.text))];
  const start = acts[0] ? new URL(acts[0].url).origin + new URL(acts[0].url).pathname : '';
  const steps = acts.map((e) => {
    const where = e.name ? `the ${e.role} "${e.name}"` : `the ${e.role}`;
    const base = { act: e.act, role: e.role, name: e.name, sel: e.sel, x: e.x, y: e.y, url: e.url };
    if (e.act === 'type') return { ...base, text: caption && e.text === caption ? '$CAPTION' : e.text, desc: `type into ${where}` };
    if (e.act === 'upload') return { act: 'upload', sel: e.sel, accept: e.accept, file: '$MEDIA', desc: 'attach the file' };
    if (e.act === 'key') return { act: 'key', key: e.key, desc: `press ${e.key}` };
    return { ...base, desc: `click ${where}` };
  });
  return { site, start, recordedAt: new Date().toISOString(), steps, success };
}

export async function startRecorder(site, { caption = '', onEvent = () => {} } = {}) {
  mkdirSync(REC_DIR, { recursive: true });
  mkdirSync(RECIPE_DIR, { recursive: true });
  const rawFile = join(REC_DIR, `${site}-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.jsonl`);
  const events = [];
  const browser = await connect();
  const ctx = browser.contexts()[0];
  await ctx.exposeBinding('__aiRec', (_src, payload) => {
    let e; try { e = JSON.parse(payload); } catch { return; }
    if (IGNORE_URL.test(e.url || '')) return;
    events.push(e);
    appendFileSync(rawFile, JSON.stringify(e) + '\n');
    onEvent(e);
  }).catch(() => {});
  await ctx.addInitScript(recorderInPage);
  // Some tabs you opened yourself make Playwright hang forever -- give each one 3s, then move on.
  for (const p of ctx.pages()) await Promise.race([p.evaluate(recorderInPage).catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
  ctx.on('page', (p) => p.evaluate(recorderInPage).catch(() => {}));

  return {
    rawFile,
    events,
    async stop() {
      const recipe = buildRecipe(site, events, { caption });
      writeFileSync(join(RECIPE_DIR, `${site}.json`), JSON.stringify(recipe, null, 2));
      await browser.close().catch(() => {});
      return { recipe, recipeFile: join(RECIPE_DIR, `${site}.json`), rawFile };
    },
  };
}

// CLI
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const site = process.argv[2];
  const caption = process.argv[3] || '';
  if (!site) { console.log('usage: node server/agent/recorder.js <site> [caption]'); process.exit(1); }
  const stopFile = join(REC_DIR, `STOP-${site}`);
  if (existsSync(stopFile)) unlinkSync(stopFile);
  const rec = await startRecorder(site, { caption, onEvent: (e) => console.log(`[rec] ${e.act}${e.name ? ` ${e.role} "${e.name}"` : ''}${e.text ? ` "${e.text.slice(0, 40)}"` : ''}${e.files ? ` ${e.files.join(',')}` : ''}  (${e.url.slice(0, 50)})`) });
  console.log(`RECORDING ${site}. Post by hand in the AI Posting Browser. Stop: touch ${stopFile}`);
  let stopping = false;
  const finish = async () => {
    if (stopping) return; stopping = true;
    const { recipe, recipeFile } = await rec.stop();
    console.log(`\nSAVED ${recipeFile}: ${recipe.steps.length} steps, success check: ${JSON.stringify(recipe.success)}`);
    for (const s of recipe.steps) console.log(`  - ${s.desc}${s.sel ? `  [${s.sel}]` : ''}`);
    process.exit(0);
  };
  process.on('SIGINT', finish); process.on('SIGTERM', finish);
  setInterval(() => { if (existsSync(stopFile)) { unlinkSync(stopFile); finish(); } }, 1000);
}
