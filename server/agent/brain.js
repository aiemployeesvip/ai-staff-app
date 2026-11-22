// BRAIN: Bonsai picks ONE next action. Input: the goal, the current page (from the observer), the
// result of the last action, and the last few actions. Output: one JSON action, validated.
// It never decides whether the whole task is done -- the runner's code checks own that.
import { ask } from '../bonsai.js';
import { forBrain } from './observer.js';

const SYSTEM = [
  'You operate a web browser to reach a GOAL. Each turn you see the current page as a numbered list of',
  'elements: id role "name" @x,y. Reply with ONE JSON object and nothing else. Allowed actions:',
  '{"action":"click","id":N,"why":"..."}',
  '{"action":"type","id":N,"text":"...","why":"..."}',
  '{"action":"key","key":"Enter","why":"..."}',
  '{"action":"goto","url":"https://...","why":"..."}',
  '{"action":"done","why":"..."}      -- only if the GOAL is visibly achieved on this page',
  '{"action":"fail","why":"..."}      -- only if the GOAL is impossible here',
  'Rules: use only ids from the list. Pick the element whose name best matches what the GOAL needs.',
  'If a popup or banner is in the way (Not now, Close, Dismiss, Accept), close it first.',
  'Do not repeat an action that just failed; try a different element.',
].join('\n');

function parse(reply) {
  const m = String(reply).match(/\{[\s\S]*\}/);
  if (!m) return null;
  let o = null;
  try { o = JSON.parse(m[0]); } catch {
    try { o = JSON.parse(m[0].replace(/'/g, '"').replace(/,\s*}/g, '}')); } catch { return null; }
  }
  const a = String(o.action || '').toLowerCase();
  if (!['click', 'type', 'key', 'goto', 'done', 'fail'].includes(a)) return null;
  const out = { action: a, why: String(o.why || '').slice(0, 120) };
  if (a === 'click' || a === 'type') { out.id = Number(o.id); if (!Number.isInteger(out.id)) return null; }
  if (a === 'type') { out.text = String(o.text ?? ''); }
  if (a === 'key') out.key = String(o.key || 'Enter');
  if (a === 'goto') { out.url = String(o.url || ''); if (!/^https?:\/\//.test(out.url)) return null; }
  return out;
}

/**
 * decide({ goal, snap, last, history }) -> { action, id?, text?, key?, url?, why } or { action:'fail' }.
 * last: { action, ok, detail } of the previous step (or null). history: recent actions (strings).
 */
export async function decide({ goal, snap, last = null, history = [], lessons = '' }) {
  const ids = new Set(snap.els.map((e) => e.i));
  const user = [
    `GOAL: ${goal}`,
    lessons,   // what worked / failed on earlier runs of this task (from Hindsight)
    `URL: ${snap.url}`,
    `TITLE: ${snap.title}`,
    snap.notes?.length ? `NOTES: ${snap.notes.join(' | ')}` : '',
    last ? `LAST: ${last.desc || last.action} -> ${last.ok ? 'worked' : 'FAILED'} (${last.detail})` : 'LAST: (start)',
    history.length ? `RECENT: ${history.slice(-4).join(' ; ')}` : '',
    'ELEMENTS:',
    forBrain(snap),
  ].filter(Boolean).join('\n');

  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await ask([{ role: 'system', content: SYSTEM }, { role: 'user', content: user }], { maxTokens: 120, temperature: attempt ? 0.3 : 0 });
    const a = parse(reply);
    if (a && (!('id' in a) || ids.has(a.id))) return { ...a, raw: reply };
  }
  return { action: 'fail', why: 'brain gave no usable action' };
}
