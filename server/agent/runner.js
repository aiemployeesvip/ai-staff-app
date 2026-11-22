// TASK RUNNER: the step list and every "done?" check live here in code, not in the model.
//
// task = {
//   name: 'facebook-post',                 // Hindsight key
//   context: 'Posting to Facebook',        // told to the brain with every step
//   start: 'https://www.facebook.com/',    // optional first page
//   vars: { caption, media },              // per-run values ($CAPTION / $MEDIA in Hindsight)
//   steps: [{ goal, check: async (page, snap) => bool, upload?: filePath, maxActions? }],
//   done: async (page, snap) => bool,      // final verification; Hindsight is saved only if it passes
// }
//
// For each step: already satisfied? -> skip. Else replay Hindsight (selector hint first, GUI-Owl from the
// saved description second). If the replay doesn't pass the step's check, Bonsai picks actions one at a
// time. Any action that fails verification gets a GUI-Owl retry. Screenshot after every action.
import { noteToolRun, BUILDER_FOR } from './tools.js';
import { lessonsFor, lessonsBlock, recordRun } from '../memory.js';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR } from '../config.js';
import { observe } from './observer.js';
import * as X from './executor.js';
import { decide } from './brain.js';
import { owlFind } from './owl.js';
import * as H from './hindsight.js';
import { canPost, notePost } from './ratelimit.js';

const STEP_GAP_MS = 1500;   // every action is spaced at least 1.5s from the next
const siteOf = (task) => task.name.replace(/-post$/, '');

const RUNS_DIR = join(DATA_DIR, 'agent-runs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (s) => String(s).replace(/[^a-z0-9]+/gi, '-').slice(0, 40).replace(/^-|-$/g, '');
const ROLE_WORD = { button: 'button', link: 'link', textbox: 'text box', searchbox: 'search box', combobox: 'dropdown', checkbox: 'checkbox', radio: 'option', menuitem: 'menu item', tab: 'tab', file: 'file picker', clickable: 'item', switch: 'switch', option: 'option' };

// Popups that block clicks. Matched against the snapshot (no extra waiting); conservative on purpose --
// never "Close" (that's how the post composer itself is closed).
const POPUP = /^(not now|maybe later|skip|got it|dismiss|no thanks|turn on later|allow all cookies|accept all cookies|accept all|only allow essential cookies|decline optional cookies)$/i;

function region(el, vw = 1900, vh = 950) {
  const v = el.y < vh / 3 ? 'top' : el.y > (2 * vh) / 3 ? 'bottom' : 'middle';
  const h = el.x < vw / 3 ? 'left' : el.x > (2 * vw) / 3 ? 'right' : 'center';
  return `${v}-${h}`;
}
const label = (el) => `the ${ROLE_WORD[el.r] || el.r} "${el.n}"`;
function describe(act, el, a = {}) {
  if (act === 'goto') return `go to ${a.url}`;
  if (act === 'key') return `press ${a.key}`;
  const where = el ? `${label(el)} (${region(el)} of the screen)` : 'the target';
  if (act === 'type') return `type "${a.text}" into ${where}`;
  if (act === 'upload') return `attach the file using ${where}`;
  return `click ${where}`;
}
function owlDescription(el, stepGoal) {
  if (!el) return stepGoal;
  const what = el.n ? `${ROLE_WORD[el.r] || 'element'} labeled "${el.n}"` : (ROLE_WORD[el.r] || 'element');
  return `the ${what}, in the ${region(el).replace('-', ' ')} part of the screen`;
}

// Find a recorded action's element in the current page: exact role+name, then name, then name prefix.
function findByHint(snap, hint) {
  if (!hint) return null;
  const n = (hint.name || '').toLowerCase();
  const near = (list) => {
    if (list.length <= 1 || hint.x == null) return list[0] || null;
    return list.slice().sort((a, b) => Math.hypot(a.x - hint.x, a.y - hint.y) - Math.hypot(b.x - hint.x, b.y - hint.y))[0];
  };
  if (!n) { const same = snap.els.filter((e) => e.r === hint.role); return same.length === 1 || hint.x != null ? near(same) : null; }
  return near(snap.els.filter((e) => e.r === hint.role && e.n.toLowerCase() === n))
    || near(snap.els.filter((e) => e.n.toLowerCase() === n))
    || near(snap.els.filter((e) => e.r === hint.role && e.n.toLowerCase().startsWith(n.slice(0, 14))));
}

async function performById(page, act, el, a, file) {
  if (act === 'goto') return X.goto(page, a.url);
  if (act === 'key') return X.key(page, a.key || 'Enter');
  if (!el) return { ok: false, changed: false, detail: 'element not on the page' };
  if (act === 'type') return X.type(page, el.i, a.text);
  if (act === 'upload') return X.upload(page, el.i, file);
  return X.click(page, el.i);
}
async function performAt(page, act, pt, a, file) {
  if (act === 'type') return X.typeAt(page, pt.x, pt.y, a.text);
  if (act === 'upload') return X.uploadAt(page, pt.x, pt.y, file);
  return X.clickAt(page, pt.x, pt.y);
}

export async function runTask(page, task, { log = () => {}, useHindsight = true, maxActions = 7 } = {}) {
  const vars = task.vars || {};
  const runDir = join(RUNS_DIR, `${task.name}-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`);
  mkdirSync(runDir, { recursive: true });
  let shots = 0;
  const shot = async (what) => { try { await page.screenshot({ path: join(runDir, `${String(++shots).padStart(2, '0')}-${slug(what)}.png`), timeout: 6000 }); } catch { /* */ } };
  const trail = [];
  const t0run = Date.now();
  const L = (m) => { const line = `[${String(Math.round((Date.now() - t0run) / 1000)).padStart(3)}s] ${m}`; trail.push(line); log(line); };
  const stats = { brainCalls: 0, owlCalls: 0, replayed: 0 };
  const saved = useHindsight ? H.recipe(task.name) : null;
  // Lessons from earlier runs of this task (Hindsight task memory), shown to Bonsai on every decision.
  const lessons = lessonsBlock(await lessonsFor(task.context || task.name, { site: siteOf(task) }));
  if (lessons) L(`lessons from past runs:\n${lessons}`);
  const recorded = [];
  // Every run is logged: full play-by-play in <runDir>/log.json, one summary line in agent-runs/log.jsonl.
  const finish = async (ok, error = null) => {
    await shot(ok ? 'final-success' : 'final-failed');
    try {
      writeFileSync(join(runDir, 'log.json'), JSON.stringify({ task: task.name, ok, error, stats, trail }, null, 2));
      appendFileSync(join(RUNS_DIR, 'log.jsonl'), JSON.stringify({ at: new Date().toISOString(), task: task.name, ok, error, stats, runDir }) + '\n');
    } catch { /* */ }
    recordRun({ task: task.context || task.name, site: siteOf(task), ok, error, trail });
    noteToolRun({ name: task.name, kind: 'runner', site: siteOf(task), params: Object.keys(vars),
      description: task.context || task.name, source: { builder: BUILDER_FOR[task.name] || null } }, { ok, error, runDir });   // success -> tool   // so the next run learns from this one
    return { ok, error, trail, runDir, stats, hindsightSaved: ok };
  };

  const dismiss = async (snap) => {
    const p = snap?.els.find((e) => (e.r === 'button' || e.r === 'link') && POPUP.test(e.n));
    if (!p) return false;
    const r = await X.click(page, p.i);
    L(`  closed popup "${p.n}" (${r.ok ? 'ok' : r.detail})`);
    return true;
  };

  const lim = canPost(siteOf(task));
  if (!lim.ok) { L(`NOT POSTING: ${lim.reason}`); return finish(false, `rate limit: ${lim.reason}`); }
  if (task.start) {
    const r = await X.goto(page, task.start);
    L(`goto ${task.start} -> ${r.ok ? 'ok' : 'FAIL'} (${r.detail})`);
    if (!r.ok) return finish(false, `could not open ${task.start}`);
  }

  for (let si = 0; si < task.steps.length; si++) {
    const step = task.steps[si];
    const file = step.upload ? H.fromPlaceholders(step.upload, vars) : null;
    // Bonsai gets the whole checklist, with the current item marked, and works only on that item.
    const checklist = task.steps.map((s2, i) => `${i < si ? '[x]' : '[ ]'} ${s2.goal}${i === si ? '   <-- DO THIS ONE NOW' : ''}`).join('\n');
    const goal = `${task.context || 'Complete the task'}.\nCHECKLIST:\n${checklist}`;
    const check = async () => { const snap = await observe(page); let pass = false; try { pass = !!(await step.check(page, snap)); } catch { /* */ } return { pass, snap }; };
    const stepActs = [];
    L(`STEP ${si + 1}/${task.steps.length}: ${step.goal}`);
    if (si === task.steps.length - 1) notePost(siteOf(task));   // the publish step: counts as a post from here
    let { pass, snap } = await check();
    if (pass) { L('  already satisfied'); recorded.push([]); continue; }

    // 0) Plain code first (known Playwright steps). No model.
    if (step.do) {
      let r;
      await sleep(STEP_GAP_MS);
      try { r = await step.do(page, vars, L); } catch (e) { r = { detail: e.message.split('\n')[0].slice(0, 140) }; }
      ({ pass, snap } = await check());
      L(`  [code] ${r?.detail || 'done'} -> ${pass ? 'PASS' : 'FAIL'}`);
      if (pass) { L(`  STEP ${si + 1} passed`); recorded.push([]); continue; }
      if (page.isClosed()) return finish(false, 'the tab was closed mid-task');
      await shot(`step-${si + 1}-code-failed`);
      L('  code step did not pass -> Hindsight / Bonsai');
    }

    // 1) Hindsight replay: selector hint first, GUI-Owl from the saved description second.
    const recipe = saved?.steps?.[si];
    if (recipe?.length) {
      L(`  replaying ${recipe.length} saved action(s) from Hindsight`);
      for (const act of recipe) {
        await sleep(STEP_GAP_MS);
        snap = await observe(page);
        if (await dismiss(snap)) snap = await observe(page);
        const a = { text: H.fromPlaceholders(act.text, vars), key: act.key, url: act.url };
        let r;
        const el = ['click', 'type', 'upload'].includes(act.act) ? findByHint(snap, act.hint) : null;
        if (el || ['goto', 'key'].includes(act.act)) r = await performById(page, act.act, el, a, file);
        if (!r?.ok && ['click', 'type', 'upload'].includes(act.act)) {
          stats.owlCalls++;
          const t0 = Date.now();
          const o = await owlFind(page, act.owl || act.desc);
          L(`  GUI-Owl answered in ${((Date.now() - t0) / 1000).toFixed(0)}s: ${o.point ? `${o.point.x},${o.point.y}` : o.reply}`);
          if (o.point) { r = await performAt(page, act.act, o.point, a, file); r.detail = `GUI-Owl @${o.point.x},${o.point.y}: ${r.detail}`; }
          else r = { ok: false, detail: `hint missing and GUI-Owl could not find it (${o.reply})` };
        }
        L(`  [replay] ${act.desc} -> ${r.ok ? 'PASS' : 'FAIL'} (${r.detail})`);
        if (page.isClosed()) { L('  the tab was closed mid-task'); return finish(false, 'the tab was closed mid-task'); }
        if (!r.ok) await shot(`replay-failed ${act.desc}`);
        if (r.ok) { stepActs.push(act); stats.replayed++; }
      }
      ({ pass, snap } = await check());
      if (pass) { L(`  STEP ${si + 1} passed (Hindsight replay)`); recorded.push(stepActs); continue; }
      L('  replay did not pass the check -> Bonsai takes over');
    }

    // 2) Bonsai picks actions one at a time until the code check passes.
    let last = null;
    const hist = [];
    for (let n = 0; n < (step.maxActions || maxActions) && !pass; n++) {
      snap = await observe(page);
      if (await dismiss(snap)) { ({ pass, snap } = await check()); if (pass) break; }
      stats.brainCalls++;
      const a = await decide({ goal, snap, last, history: hist, lessons });
      if (a.action === 'done') {
        ({ pass } = await check());
        if (pass) break;
        L(`  Bonsai said done, but the check disagrees`);
        last = { desc: 'said the step was done', ok: false, detail: 'the check says it is NOT done yet; do the next action' };
        hist.push('said done=wrong');
        continue;
      }
      if (a.action === 'fail') { L(`  Bonsai gave up: ${a.why}`); break; }
      const el = 'id' in a ? snap.els.find((e) => e.i === a.id) : null;
      const act = step.upload && a.action === 'click' ? 'upload' : a.action;
      await sleep(STEP_GAP_MS);
      const desc = describe(act, el, a);
      let r = await performById(page, act, el, a, file);
      // 3) GUI-Owl fallback: the element was missing or the action changed nothing.
      if (!r.ok && el && ['click', 'type', 'upload'].includes(act)) {
        L(`  ${desc} -> FAIL (${r.detail}); asking GUI-Owl`);
        stats.owlCalls++;
        const o = await owlFind(page, owlDescription(el, step.goal));
        if (o.point) { r = await performAt(page, act, o.point, a, file); r.detail = `GUI-Owl @${o.point.x},${o.point.y}: ${r.detail}`; }
      }
      L(`  ${desc} -> ${r.ok ? 'PASS' : 'FAIL'} (${r.detail})${a.why ? `   [why: ${a.why}]` : ''}`);
      if (page.isClosed()) { L('  the tab was closed mid-task'); return finish(false, 'the tab was closed mid-task'); }
      if (!r.ok) await shot(`failed ${desc}`);
      if (r.ok) {
        stepActs.push({
          act, desc, owl: owlDescription(el, step.goal),
          hint: el ? { role: el.r, name: el.n, x: el.x, y: el.y } : null,
          ...(act === 'type' ? { text: H.toPlaceholders(a.text, vars) } : {}),
          ...(act === 'upload' ? { file: '$MEDIA' } : {}),
          ...(act === 'key' ? { key: a.key } : {}),
          ...(act === 'goto' ? { url: a.url } : {}),
        });
      }
      last = { desc, ok: r.ok, detail: r.detail };
      hist.push(`${desc}=${r.ok ? 'ok' : 'failed'}`);
      ({ pass, snap } = await check());
    }
    if (!pass) {
      if (snap?.notes?.length) L(`  page notes: ${snap.notes.join(' | ')}`);
      L(`  STEP ${si + 1} FAILED`);
      return finish(false, `step ${si + 1} failed: ${step.goal}`);
    }
    L(`  STEP ${si + 1} passed`);
    recorded.push(stepActs);
  }

  let ok = true;
  if (task.done) {
    const snap = await observe(page);
    try { ok = !!(await task.done(page, snap)); } catch { ok = false; }
    L(`FINAL CHECK: ${ok ? 'passed' : 'FAILED'}${!ok && snap.notes?.length ? ` (page notes: ${snap.notes.join(' | ')})` : ''}`);
  }
  if (ok) { H.save(task.name, recorded); L(`Hindsight saved for "${task.name}"`); }
  return finish(ok, ok ? null : 'final check failed');
}
