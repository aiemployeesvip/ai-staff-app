// TOOLS: every task that succeeds becomes a reusable tool. Next time the same kind of task comes up,
// the tool runs the proven steps directly (no model deciding each click); Bonsai only steps in if the
// tool breaks. Stored one file per tool in DATA_DIR/tools/<name>.json, with usage stats.
//
// Three kinds, one per place a task can succeed:
//   recipe   -- a recording you made by hand (replay.js), e.g. post-to-tiktok. Inputs: caption, media.
//   runner   -- a task Bonsai/code completed step by step (runner.js); its proven actions are kept in
//               hindsight.json and replayed. Inputs: the task builder's variables.
//   computer -- a GUI-Owl computer task that finished (server/owl.js); the approved plan is reused, so
//               the next preview is instant. Running it still goes through your approval.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR } from '../config.js';

export const TOOLS_DIR = join(DATA_DIR, 'tools');
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'tool';
const file = (name) => join(TOOLS_DIR, `${slug(name)}.json`);
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function getTool(name) { try { return JSON.parse(readFileSync(file(name), 'utf8')); } catch { return null; } }
export function listTools() {
  if (!existsSync(TOOLS_DIR)) return [];
  return readdirSync(TOOLS_DIR).filter((f) => f.endsWith('.json'))
    .map((f) => { try { return JSON.parse(readFileSync(join(TOOLS_DIR, f), 'utf8')); } catch { return null; } })
    .filter(Boolean).sort((a, b) => (b.successes || 0) - (a.successes || 0));
}
export function deleteTool(name) { try { unlinkSync(file(name)); return true; } catch { return false; } }

function write(tool) { mkdirSync(TOOLS_DIR, { recursive: true }); writeFileSync(file(tool.name), JSON.stringify(tool, null, 2)); return tool; }

/**
 * Record a task run. A success creates the tool (or refreshes it with the newest proven version);
 * a failure only counts against an existing tool. Returns the tool (or null).
 * spec: { name, kind, description, site?, params?: [..], source: {...} }
 */
export function noteToolRun(spec, { ok, error = null, runDir = null } = {}) {
  const old = getTool(spec.name);
  if (!old && !ok) return null;   // only successes create tools
  const now = new Date().toISOString();
  const tool = {
    ...(old || { createdAt: now, uses: 0, successes: 0, failures: 0 }),
    ...(ok ? { ...spec, name: slug(spec.name) } : {}),     // a success updates the steps/plan to the latest that worked
    uses: (old?.uses || 0) + 1,
    successes: (old?.successes || 0) + (ok ? 1 : 0),
    failures: (old?.failures || 0) + (ok ? 0 : 1),
    lastUsed: now, lastResult: ok ? 'success' : `failed: ${String(error || '').slice(0, 160)}`, lastRunDir: runDir,
    ...(ok ? { lastSuccess: now } : {}),
  };
  if (!tool.name) tool.name = slug(spec.name);
  return write(tool);
}

/** Best tool for a task description (exact match first, then close wording). null if none is close. */
export function findTool(text, { kind = null, site = null } = {}) {
  const q = norm(text);
  const pool = listTools().filter((t) => (!kind || t.kind === kind) && (!site || t.site === site));
  const exact = pool.find((t) => norm(t.description) === q || t.name === slug(text));
  if (exact) return exact;
  const words = new Set(q.split(' ').filter((w) => w.length > 2));
  let best = null, bestScore = 0;
  for (const t of pool) {
    const tw = new Set(norm(t.description).split(' ').filter((w) => w.length > 2));
    const inter = [...words].filter((w) => tw.has(w)).length;
    const score = inter / Math.max(1, new Set([...words, ...tw]).size);   // Jaccard overlap
    if (score > bestScore) { best = t; bestScore = score; }
  }
  return bestScore >= 0.8 ? best : null;   // computer tasks: only near-identical wording reuses a plan
}

/** Run a tool by name. recipe/runner tools post for real; computer tools are queued for your approval. */
export async function runTool(name, args = {}, { log = () => {}, hidden = true } = {}) {
  const tool = getTool(name);
  if (!tool) return { ok: false, error: `no tool named ${name}` };
  if (tool.kind === 'recipe') {
    const { postWithRecipe } = await import('./replay.js');
    const r = await postWithRecipe(tool.source.recipe, { caption: args.caption || '', media: args.media || null }, { log, hidden });
    return { ok: r.status === 'done', error: r.detail, status: r.status };
  }
  if (tool.kind === 'runner') {
    const T = await import('./tasks.js');
    const build = T[tool.source.builder];
    if (typeof build !== 'function') return { ok: false, error: `task builder ${tool.source.builder} is gone` };
    const { connect, newTab } = await import('./browser.js');
    const { runTask } = await import('./runner.js');
    const browser = await connect();
    try {
      const page = await newTab(browser, { hidden });
      const r = await runTask(page, build(args), { log, useHindsight: true });
      return { ok: r.ok, error: r.error, runDir: r.runDir };
    } finally { await browser.close().catch(() => {}); }
  }
  if (tool.kind === 'computer') return { ok: false, needsApproval: true, plan: tool.source.plan, steps: tool.source.planSteps, command: tool.source.command };
  return { ok: false, error: `unknown tool kind ${tool.kind}` };
}

// Which task-builder function in tasks.js made a runner task (by its task.name).
export const BUILDER_FOR = { 'x-post': 'xPost', 'instagram-post': 'instagramPost', 'tiktok-post': 'tiktokPost', 'youtube-post': 'youtubePost', 'facebook-post': 'facebookPost' };
