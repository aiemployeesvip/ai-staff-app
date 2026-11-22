// REPLAY: run a recorded recipe with plain Playwright -- no model. Per step:
//   1. the recorded selector (if several match, the one nearest where it was recorded)
//   2. role + name from the observer
//   3. GUI-Owl, finding the element from its description
// Then wait for the recorded success message (keeps waiting while the site says it's still working).
// Everything is logged to DATA_DIR/agent-runs/<site>-replay-<time>/log.json and agent-runs/log.jsonl.
import { noteToolRun } from './tools.js';
import { recordRun } from '../memory.js';
import { readFileSync, mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR, RECIPE_DIR } from '../config.js';
import BUNDLED_RECIPES from '../recipes/bundled.js';
import { observe, settle } from './observer.js';
import * as X from './executor.js';
import { owlFind } from './owl.js';

import { canPost, notePost } from './ratelimit.js';

const STEP_GAP_MS = 1500;   // every action is spaced at least 1.5s from the next

// After attaching a file, wait until the site says the upload is finished before doing anything else.
// Keeps waiting while it shows upload/processing progress (up to 10 min); if it never shows any upload
// status at all (e.g. a photo that attaches instantly), carry on after 15s.
const UPLOAD_DONE = /upload complete|uploaded|processing (complete|done)|checks complete|no issues found|video (is )?ready/i;
const UPLOADING = /uploading|\d{1,3}\s?%|processing|still uploading|please wait|checking/i;
// Only short visible status text counts -- not links, menus or footers (Instagram's footer has a
// "Contact Uploading & Non-Users" link that once stalled a post for 10 minutes).
async function statusShown(page, re) {
  return page.evaluate((src) => {
    const rx = new RegExp(src, 'i');
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('a, nav, footer, [role=navigation], [role=link], [role=contentinfo]')) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();
      if (!own || own.length > 60 || !rx.test(own)) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return true;
    }
    return false;
  }, re.source).catch(() => false);
}
// noStatusMs: how long to wait when the site never shows any upload status (a recipe can shorten it --
// Instagram shows none, and its next step waits for the Next button anyway).
// doneGraceMs: once the upload status disappears, how long to wait before moving on (default 20s).
async function waitUploadDone(page, L, noStatusMs = 15_000, doneGraceMs = 20_000) {
  const start = Date.now();
  let lastSeenWorking = 0;
  while (Date.now() - start < 600_000 && !page.isClosed()) {
    if (await statusShown(page, UPLOAD_DONE)) { L(`   upload finished (${Math.round((Date.now() - start) / 1000)}s)`); return true; }
    if (await statusShown(page, UPLOADING)) lastSeenWorking = Date.now();
    else if (!lastSeenWorking && Date.now() - start > noStatusMs) { L('   no upload status shown; continuing'); return true; }
    else if (lastSeenWorking && Date.now() - lastSeenWorking > doneGraceMs) { L('   upload status gone; continuing'); return true; }
    await sleep(1500);
  }
  return false;
}

const RUNS_DIR = join(DATA_DIR, 'agent-runs');
const WORKING = /^(sharing|posting|uploading|processing|publishing|checking|saving)/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Your own recording (DATA_DIR/recipes) wins; otherwise the generic one embedded in the app.
export function loadRecipe(site) {
  try { return JSON.parse(readFileSync(join(RECIPE_DIR, `${site}.json`), 'utf8')); } catch { /* fall back */ }
  return BUNDLED_RECIPES[site] ? JSON.parse(JSON.stringify(BUNDLED_RECIPES[site])) : null;
}
export const hasRecipe = (site) => !!loadRecipe(site);

// Recorded selector -> Playwright locator; if several match, the visible one nearest the recorded spot.
async function bySelector(page, step) {
  if (!step.sel) return null;
  const loc = page.locator(step.sel);
  const n = Math.min(await loc.count().catch(() => 0), 15);
  let best = null, bestD = Infinity;
  for (let i = 0; i < n; i++) {
    const el = loc.nth(i);
    const b = await el.boundingBox().catch(() => null);
    if (!b || b.width < 2 || b.height < 2) continue;
    if (step.pickFirst) return el;   // e.g. YouTube's title box: first of several #textbox, whatever the window size
    const d = step.x == null ? 0 : Math.hypot(b.x + b.width / 2 - step.x, b.y + b.height / 2 - step.y);
    if (d < bestD) { best = el; bestD = d; }
  }
  return best;
}
function byName(snap, step) {
  if (!step.name) return null;
  const n = step.name.toLowerCase();
  const list = snap.els.filter((e) => e.r === step.role && e.n.toLowerCase() === n);
  const pool = list.length ? list : snap.els.filter((e) => e.n.toLowerCase() === n);
  if (!pool.length) return null;
  return pool.slice().sort((a, b) => Math.hypot(a.x - step.x, a.y - step.y) - Math.hypot(b.x - step.x, b.y - step.y))[0];
}

// Fill the extra YouTube fields from the app (description, tags) on the upload Details page.
// Best-effort and non-fatal: a field whose box isn't found is skipped, the post still goes out.
async function applyYoutubeMeta(page, yt, L) {
  if (!yt) return;
  if (yt.description && String(yt.description).trim()) {
    try {
      const box = page.locator('#description-textarea #textbox, ytcp-social-suggestions-textbox[id="description-textarea"] #textbox').first();
      if (await box.count().catch(() => 0)) { await box.click({ timeout: 5000 }); await page.keyboard.type(String(yt.description).slice(0, 4900), { delay: 3 }); await settle(page, { maxMs: 2000 }); L('   YT: set description'); }
      else L('   YT: description box not found (skipped)');
    } catch (e) { L(`   YT: description skipped (${e.message.split('\n')[0].slice(0, 50)})`); }
  }
  if (yt.tags && String(yt.tags).trim()) {
    try {
      const more = page.getByRole('button', { name: /show more/i }).first();
      if (await more.count().catch(() => 0)) { await more.click({ timeout: 4000 }); await page.waitForTimeout(700); }
      const tags = page.locator('#tags-container #text-input, input[aria-label*="tag" i]').first();
      if (await tags.count().catch(() => 0)) { await tags.click({ timeout: 4000 }); await page.keyboard.type(String(yt.tags).slice(0, 480), { delay: 3 }); L('   YT: set tags'); }
      else L('   YT: tags box not found (skipped)');
    } catch (e) { L(`   YT: tags skipped (${e.message.split('\n')[0].slice(0, 50)})`); }
  }
}

// A recipe can list popup buttons to click away whenever they show up (e.g. Instagram's "video posts
// are now shared as reels" -> OK, which can appear late and sit on top of the Next button).
// Only exact button text inside a dialog counts.
async function dismissPopups(page, labels, L) {
  for (const label of labels) {
    const btn = page.locator(`div[role="dialog"] button:text-is("${label}"), div[role="dialog"] div[role="button"]:text-is("${label}")`).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click({ timeout: 3000 }).catch(() => {});
      L(`   closed a "${label}" popup`);
      await sleep(600);
    }
  }
}

async function doStep(page, step, vars, L) {
  if (step.act === 'youtube-meta') { await applyYoutubeMeta(page, vars.youtube, L); return { ok: true, detail: 'applied YouTube details' }; }
  // Made-for-kids radio follows the app's choice (default: not made for kids).
  if (step.ytMadeForKids) { const mfk = vars.youtube?.madeForKids === 'Made for kids'; step = { ...step, sel: mfk ? 'tp-yt-paper-radio-button[name="VIDEO_MADE_FOR_KIDS_MFK"]' : 'tp-yt-paper-radio-button[name="VIDEO_MADE_FOR_KIDS_NOT_MFK"]', name: mfk ? "Yes, it's made for kids" : "No, it's not made for kids" }; }
  if (step.act === 'key') return X.key(page, step.key);
  if (step.act === 'upload') {
    const file = vars.media;
    if (!file) return { ok: true, detail: 'no file for this post (text only), skipped' };
    // Some sites only create the file field when you click their button (LinkedIn's "Video"), which
    // opens the computer's file picker. Catch that picker and hand it the file -- no dialog shows.
    if (step.trigger && !(await page.locator('input[type="file"]').count().catch(() => 0))) {
      const chooser = page.waitForEvent('filechooser', { timeout: 15_000 });
      chooser.catch(() => {});   // never leave this unhandled: a stray rejection here once crashed the whole backend
      try {
        const btn = page.locator(step.trigger).first();
        try { await btn.click({ timeout: 8000 }); }
        catch (e) { L(`    ${step.trigger}: normal click blocked (${e.message.split('\n')[0].slice(0, 50)}); forcing it`); await btn.click({ timeout: 5000, force: true }); }
        await (await chooser).setFiles(file);
        await settle(page, { maxMs: 6000 });
        return { ok: true, detail: `file given via ${step.trigger}` };
      } catch (e) { L(`    upload via ${step.trigger} failed: ${e.message.split('\n')[0].slice(0, 80)}; trying the file field directly`); }
      // falls through: the click may have created the file field even without a picker showing up
    }
    const tries = [step.sel, step.accept ? `input[type="file"][accept="${step.accept}"]` : null, 'input[type="file"]'].filter(Boolean);
    for (const s of tries) {
      const loc = page.locator(s).first();
      if (await loc.count().catch(() => 0)) {
        try { await loc.setInputFiles(file); await settle(page, { maxMs: 6000 }); return { ok: true, detail: `file set on ${s}` }; }
        catch (e) { L(`    upload via ${s} failed: ${e.message.split('\n')[0].slice(0, 80)}`); }
      }
    }
    return { ok: false, detail: 'no file input found' };
  }
  const text = step.text === '$CAPTION' ? vars.caption : step.text;
  // 1) recorded selector (give it up to 20s to appear -- e.g. after a video finishes uploading)
  let el = await bySelector(page, step);
  for (let w = 0; !el && step.sel && w < 20; w++) { await sleep(1000); el = await bySelector(page, step); }
  if (el && step.publish) {
    // The final Post/Publish button is often greyed out until the site has the video (X). Wait for it
    // to light up, then click immediately -- instead of a fixed wait after the upload.
    const t0 = Date.now();
    const off = () => el.evaluate((n) => { const b = n.closest('button, [role="button"]') || n; return !!(b.disabled || b.getAttribute('aria-disabled') === 'true'); }).catch(() => false);
    while (await off() && Date.now() - t0 < 90_000) await sleep(500);
    if (Date.now() - t0 > 1000) L(`   waited ${Math.round((Date.now() - t0) / 1000)}s for the ${step.name || 'post'} button to turn on`);
  }
  if (el) {
    try {
      if (step.act === 'type') {
        await el.click({ timeout: 6000 });
        const cur = await el.evaluate((e) => (e.value ?? e.innerText ?? '').toString()).catch(() => '');
        if (cur.trim() && !cur.includes(text)) { await page.keyboard.press('Control+A'); await page.keyboard.press('Delete'); }
        if (!cur.includes(text)) await page.keyboard.type(text, { delay: 15 });
        await settle(page);
        // verify it landed (the site may have swapped the box while typing)
        const got = await page.evaluate(() => { const a = document.activeElement; return a ? String(a.value ?? a.innerText ?? '') : ''; }).catch(() => '');
        if (got.includes(text) || (await el.evaluate((e) => String(e.value ?? e.innerText ?? '')).catch(() => '')).includes(text)) return { ok: true, detail: `typed via ${step.sel}` };
        L(`    typed via ${step.sel} but the text isn't there; trying by name`);
      }
      try { await el.click({ timeout: 6000 }); }
      catch (e) {
        // Something is sitting on top of it (an animation, an overlay). Click the element itself instead
        // of waiting for GUI-Owl -- it's the exact element the recording named. Never for a greyed-out
        // button (e.g. Post while a video uploads): that must keep failing so it waits/retries properly.
        const disabled = await el.evaluate((n) => { const b = n.closest('button, [role="button"]') || n; return !!(b.disabled || b.getAttribute('aria-disabled') === 'true'); }).catch(() => true);
        if (disabled) throw e;
        L(`    normal click blocked (${e.message.split('\n')[0].slice(0, 60)}); clicking the element directly`);
        await el.dispatchEvent('click');
      }
      await settle(page);
      return { ok: true, detail: `clicked ${step.sel}` };
    } catch (e) { L(`    selector ${step.sel} failed: ${e.message.split('\n')[0].slice(0, 80)}`); }
  }
  // 2) role + name from the observer
  const snap = await observe(page);
  const hit = byName(snap, step);
  if (hit) {
    const r = step.act === 'type' ? await X.type(page, hit.i, text) : await X.click(page, hit.i);
    if (r.ok) return { ok: true, detail: `${r.detail} (matched "${hit.n}")` };
    L(`    by name "${hit.n}": ${r.detail}`);
  }
  // 3) GUI-Owl from the description -- never for optional steps (a popup that isn't there must not be guessed at)
  if (step.optional) return { ok: false, detail: 'not there (optional)' };
  // Live demo: never guess with GUI-Owl (it once clicked into the wrong YouTube page) -- stop and report.
  if (vars.noOwl) return { ok: false, detail: 'not found by selector or name (GUI-Owl is off for live runs)' };
  const o = await owlFind(page, step.name ? `the ${step.role} labeled "${step.name}"` : step.desc);
  if (o.point) {
    const r = step.act === 'type' ? await X.typeAt(page, o.point.x, o.point.y, text) : await X.clickAt(page, o.point.x, o.point.y);
    return { ok: r.ok, detail: `GUI-Owl @${o.point.x},${o.point.y}: ${r.detail}`, owl: true };
  }
  return { ok: false, detail: `not found (selector, name, GUI-Owl: ${o.reply})` };
}

// trace: also screenshot after every step (step-N.png), so a live run can be reviewed afterwards.
export async function replay(page, recipe, vars, { log = () => {}, dryRun = false, trace = false } = {}) {
  const runDir = join(RUNS_DIR, `${recipe.site}-replay-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`);
  mkdirSync(runDir, { recursive: true });
  const t0 = Date.now();
  const trail = [];
  const L = (m) => { const line = `[${String(Math.round((Date.now() - t0) / 1000)).padStart(3)}s] ${m}`; trail.push(line); log(line); };
  let owl = 0;
  const finish = async (ok, error = null) => {
    await page.screenshot({ path: join(runDir, ok ? 'final-success.png' : 'final-failed.png'), timeout: 6000 }).catch(() => {});
    try {
      writeFileSync(join(runDir, 'log.json'), JSON.stringify({ site: recipe.site, ok, error, owl, trail }, null, 2));
      appendFileSync(join(RUNS_DIR, 'log.jsonl'), JSON.stringify({ at: new Date().toISOString(), task: `${recipe.site}-replay`, ok, error, runDir }) + '\n');
    } catch { /* */ }
    if (!dryRun) noteToolRun({ name: `post-to-${recipe.site}`, kind: 'recipe', site: recipe.site, params: ['caption', 'media'],
      description: `Post to ${recipe.site} (caption, plus a photo or video if given), replaying your recording`, source: { recipe: recipe.site } }, { ok, error, runDir });   // success -> tool
    if (!dryRun) recordRun({ task: `post to ${recipe.site} from the recording`, site: recipe.site, ok, error, trail });   // task memory
    return { ok, error, trail, runDir, owlCalls: owl };
  };

  if (!dryRun) {
    const lim = canPost(recipe.site);
    if (!lim.ok) { L(`NOT POSTING: ${lim.reason}`); return finish(false, `rate limit: ${lim.reason}`); }
  }
  const g = await X.goto(page, recipe.start);
  L(`open ${recipe.start} -> ${g.ok ? 'ok' : 'FAIL'}`);
  if (!g.ok) return finish(false, `could not open ${recipe.start}`);

  // Stop (never click through) if the site throws a login wall, checkpoint or CAPTCHA at us.
  const CHALLENGE_URL = /\/(challenge|checkpoint|suspended|login|accounts\/login|captcha)/i;
  const CHALLENGE_TEXT = /confirm you.re human|verify (it.s you|you.re human)|enter the code|captcha|unusual activity|suspicious activity|we suspended|account (has been )?(suspended|locked|disabled)|upload limit|daily limit|limit reached|try again later/i;
  const challenged = async () => CHALLENGE_URL.test(page.url()) || await page.getByText(CHALLENGE_TEXT).first().isVisible().catch(() => false);

  // A recording made with a video/photo can't post plain text (e.g. LinkedIn's Video -> Next flow).
  // Recipes may carry separate textSteps (and textSuccess / textSuccessGone) used when there's no file.
  if (!vars.media && Array.isArray(recipe.textSteps) && recipe.textSteps.length) {
    L('text-only post: using the recording\'s text steps');
    recipe = { ...recipe, steps: recipe.textSteps,
      success: recipe.textSuccess || recipe.success, successGone: recipe.textSuccessGone || recipe.successGone,
      successUrl: recipe.textSuccessUrl || recipe.successUrl };
  }
  for (let i = 0; i < recipe.steps.length; i++) {
    const step = recipe.steps[i];
    if (dryRun && step.publish) { L(`DRY RUN: stopping before "${step.desc}" -- nothing was posted`); return finish(true, 'dry run (not posted)'); }
    if (i > 0) await sleep(STEP_GAP_MS);
    if (step.publish) notePost(recipe.site);   // counts as a post from here on, even if confirmation never shows
    if (recipe.dismiss?.length) await dismissPopups(page, recipe.dismiss, L);
    if (await challenged()) { L(`STOPPED: the site wants a person (${page.url().slice(0, 80)})`); return finish(false, 'needs you: the site is asking for a login/CAPTCHA/human check'); }
    let r;
    for (let attempt = 0; attempt < 2; attempt++) {
      try { r = await doStep(page, step, vars, L); } catch (e) { r = { ok: false, detail: e.message.split('\n')[0].slice(0, 120) }; }
      if (r.owl) owl++;
      if (r.ok || page.isClosed() || step.optional) break;
      await sleep(2500);   // the page may still be loading -- one more try
    }
    L(`${i + 1}/${recipe.steps.length} ${step.desc} -> ${r.ok ? 'OK' : 'FAIL'} (${r.detail})`);
    if (trace && !page.isClosed()) await page.screenshot({ path: join(runDir, `step-${i + 1}.png`), timeout: 4000 }).catch(() => {});
    if (page.isClosed()) return finish(false, 'the tab was closed');
    if (!r.ok && step.optional) { L(`   (optional, skipped)`); continue; }
    // skipUploadWait: the site lets you keep going while it uploads (YouTube) -- don't wait at all.
    if (r.ok && step.act === 'upload' && vars.media && step.skipUploadWait) L('   not waiting for the upload (the site finishes it in the background)');
    else if (r.ok && step.act === 'upload' && vars.media && !(await waitUploadDone(page, L, step.noStatusWaitMs, step.doneGraceMs))) return finish(false, 'the upload never finished');
    if (!r.ok) {
      await page.screenshot({ path: join(runDir, `step-${i + 1}-failed.png`), timeout: 6000 }).catch(() => {});
      // Also save what the page SAID (error banners, dialogs, limits) -- a picture alone can't show why.
      const said = await page.evaluate(() => {
        const dialogs = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], tp-yt-paper-dialog, ytcp-uploads-dialog')]
          .filter((d) => d.getBoundingClientRect().width > 0).map((d) => (d.innerText || '').trim().slice(0, 1500));
        return `URL: ${location.href}\n\nOPEN DIALOGS (${dialogs.length}):\n${dialogs.join('\n---\n')}\n\nPAGE TEXT:\n${(document.body.innerText || '').slice(0, 4000)}`;
      }).catch((e) => `could not read the page: ${e.message}`);
      try { writeFileSync(join(runDir, `step-${i + 1}-failed.txt`), said); } catch { /* */ }
      return finish(false, `step ${i + 1} failed: ${step.desc}`);
    }
  }

  // Wait for the recorded success message.
  const signals = recipe.success?.length ? recipe.success : [];
  const sigRe = signals.length ? new RegExp(signals.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 40)).join('|'), 'i')
    : /(has been shared|post was sent|been posted|video published|processing will begin|uploaded)/i;
  L(`waiting for success: ${sigRe.source.slice(0, 80)}`);
  const end = Date.now() + 180_000;
  let quietSince = Date.now();
  while (Date.now() < end && !page.isClosed()) {
    const urlOk = recipe.successUrl && page.url().includes(recipe.successUrl);
    // Sites with no "posted" message (Facebook): success = the composer closed and nothing says "Posting".
    const goneOk = recipe.successGone && !(await page.locator(recipe.successGone).first().isVisible().catch(() => true))
      && !(await page.getByText(WORKING).first().isVisible().catch(() => false));
    if (goneOk) { L(`SUCCESS: the post box closed (${recipe.successGone})`); return finish(true); }
    if (urlOk ||await page.getByText(sigRe).first().isVisible().catch(() => false)) {
      L(urlOk ? `SUCCESS: landed on ${recipe.successUrl}` : 'SUCCESS message seen');
      // Steps you did after posting (e.g. switch TikTok privacy to Everyone). Optional: never fail the post.
      for (const a of recipe.after || []) {
        await sleep(1500);
        let r; try { r = await doStep(page, a, vars, L); } catch (e) { r = { ok: false, detail: e.message.split('\n')[0].slice(0, 100) }; }
        L(`after: ${a.desc} -> ${r.ok ? 'OK' : 'skipped'} (${r.detail})`);
      }
      return finish(true);
    }
    if (await challenged()) { L(`STOPPED after posting: the site wants a person (${page.url().slice(0, 80)})`); return finish(false, 'needs you: the site is asking for a CAPTCHA/human check'); }
    if (await page.getByText(WORKING).first().isVisible().catch(() => false)) quietSince = Date.now();
    else if (Date.now() - quietSince > 45_000) break;
    await sleep(1500);
  }
  L('no success message');
  return finish(false, 'no success message after posting');
}

// One post to one site from its recording, in its own minimized tab. The tab is left open afterwards
// (closing it early once cut a post off). content: { caption, media } (media = local file path or null).
// Returns { status: 'done' | 'needs-login' | 'error', detail, steps }.
// dryRun: do every step but stop right before the publish click (nothing goes out), then close the tab.
// minimizeAfterMs: minimize this site's window that long after it opens (it keeps working minimized).
// noOwl: no GUI-Owl guessing (live demo). trace: screenshot every step.
export async function postWithRecipe(site, { caption = '', media = null, youtube = null } = {}, { log = () => {}, hidden = true, bounds = null, dryRun = false, minimizeAfterMs = 0, noOwl = false, trace = false } = {}) {
  const recipe = loadRecipe(site);
  if (!recipe) return { status: 'error', detail: `no recording for ${site}`, steps: [] };
  const { connect, newTab } = await import('./browser.js');
  let browser;
  try { browser = await connect(); } catch (e) { return { status: 'error', detail: 'the posting browser is not open', steps: [] }; }
  try {
    const page = await newTab(browser, { hidden, bounds });
    if (minimizeAfterMs > 0 && page.__windowId != null) {
      const { minimizeWindow } = await import('./cdp.js');
      const t = setTimeout(() => { if (!page.isClosed()) minimizeWindow(page.__windowId); }, minimizeAfterMs);
      t.unref?.();
    }
    const r = await replay(page, recipe, { caption, media, youtube, noOwl }, { log, dryRun, trace });
    if (dryRun) { await page.waitForTimeout(2500); await page.close().catch(() => {}); }   // show the ready-to-post state, then close
    const status = r.ok ? 'done' : /needs you|login|CAPTCHA/i.test(r.error || '') ? 'needs-login' : 'error';
    // Don't leave posting windows lying around (they hold a lot of memory). YouTube keeps uploading in
    // the page after "Publish", so give it longer; a sign-in problem stays open for you to fix.
    if (!dryRun && status !== 'needs-login' && page.__targetId) {
      const ms = status === 'done' ? (site === 'youtube' ? 15 * 60_000 : 20_000) : 90_000;
      const id = page.__targetId;
      setTimeout(() => import('./cdp.js').then(({ closeTarget }) => closeTarget(id)).catch(() => {}), ms);
    }
    return { status, detail: r.error, steps: r.trail, runDir: r.runDir };
  } catch (e) {
    return { status: 'error', detail: e.message.split('\n')[0].slice(0, 120), steps: [] };
  } finally { await browser.close().catch(() => {}); }   // disconnects only; tabs stay open
}
