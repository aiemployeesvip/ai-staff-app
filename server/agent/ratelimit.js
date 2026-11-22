// POSTING LIMIT: at most one post per site every MIN_GAP_HOURS (default 0 = off). Posting too much, too fast
// is what gets accounts flagged. A post attempt counts the moment we click the final Post/Publish
// button (even if the confirmation never shows), so a retry can never sneak a second post in.
// Stored in DATA_DIR/agent-runs/post-times.json as { site: lastPostEpochMs }.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { DATA_DIR } from '../config.js';

export const POST_TIMES_FILE = join(DATA_DIR, 'agent-runs', 'post-times.json');
export const MIN_GAP_HOURS = Number(process.env.POST_MIN_GAP_HOURS || 0);   // 0 = no limit (user turned the 3h rule off)

function load() { try { return JSON.parse(readFileSync(POST_TIMES_FILE, 'utf8')); } catch { return {}; } }

export function canPost(site, now = Date.now()) {
  const last = load()[site];
  if (!last || !(MIN_GAP_HOURS > 0)) return { ok: true, last };
  const waitMs = last + MIN_GAP_HOURS * 3600_000 - now;
  if (waitMs <= 0) return { ok: true, last };
  const mins = Math.ceil(waitMs / 60_000);
  return { ok: false, last, waitMs, reason: `${site} was posted to ${Math.round((now - last) / 60_000)} min ago; the limit is one post every ${MIN_GAP_HOURS}h -- next post allowed in ${mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`}` };
}

export function notePost(site, at = Date.now()) {
  const d = load();
  d[site] = at;
  mkdirSync(dirname(POST_TIMES_FILE), { recursive: true });
  writeFileSync(POST_TIMES_FILE, JSON.stringify(d, null, 2));
}
