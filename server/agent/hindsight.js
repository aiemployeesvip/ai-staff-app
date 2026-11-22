// HINDSIGHT: what worked last time, as plain JSON (DATA_DIR/hindsight.json).
// Saved only after a code-verified success. Each action is stored as a text description
// ('click the button "Post"') plus a selector hint ({ role, name }) -- descriptions, not coordinates,
// so a replay survives layout changes: the hint is tried first, GUI-Owl finds the description second.
// Per-post values are stored as placeholders ($CAPTION, $MEDIA) and filled back in on replay.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { DATA_DIR } from '../config.js';

export const FILE_PATH = join(DATA_DIR, 'hindsight.json');

export function loadAll() {
  try { return JSON.parse(readFileSync(FILE_PATH, 'utf8')); } catch { return {}; }
}
export function recipe(task) { return loadAll()[task] || null; }

function writeAll(all) {
  mkdirSync(dirname(FILE_PATH), { recursive: true });
  writeFileSync(FILE_PATH, JSON.stringify(all, null, 2));
}
export function save(task, steps) {
  const all = loadAll();
  all[task] = { savedAt: new Date().toISOString(), runs: (all[task]?.runs || 0) + 1, steps };
  writeAll(all);
}
export function forget(task) {
  const all = loadAll();
  delete all[task];
  writeAll(all);
}

// Real per-post values -> placeholders before saving, and back on replay.
export function toPlaceholders(text, vars) {
  const t = String(text ?? '');
  for (const [k, v] of Object.entries(vars || {})) if (v && t === String(v)) return `$${k.toUpperCase()}`;
  return t;
}
export function fromPlaceholders(text, vars) {
  return String(text ?? '').replace(/\$([A-Z]+)/g, (m, k) => (vars?.[k.toLowerCase()] ?? m));
}
