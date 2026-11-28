// LEARN FROM LOGS: turn manual recordings and run logs into Hindsight lessons, so Bonsai (and you) get
// better at posting over time.
//
//   Manual run  ->  you post by hand while the recorder watches (teach mode). The raw events are logged to
//                   DATA_DIR/recordings/<site>-<time>.jsonl, the recipe is saved, and a lesson is written:
//                   "A person posted to X by hand: 1. click ... 2. type ... Success shows '...'".
//   Automatic   ->  every replay logs DATA_DIR/agent-runs/<site>-replay-<time>/log.json; a lesson says what
//                   worked or which step failed and why.
//
// Lessons go to Hindsight (bank "bonsai-tasks", tags site:<x> + manual|auto + success|failure) and are also kept
// locally in DATA_DIR/lessons/lessons.jsonl, so they're never lost if Hindsight is off. learnFromLogs() goes
// through every log that hasn't been learned yet (DATA_DIR/lessons/learned.json), so nothing is learned twice.
//
//   node server/agent/learn.js            learn from every new log
//   node server/agent/learn.js --list x   show the saved lessons (optionally for one site)
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { DATA_DIR } from '../config.js';
import { buildRecipe, REC_DIR } from './recorder.js';

const LESSON_DIR = join(DATA_DIR, 'lessons');
const LESSONS = join(LESSON_DIR, 'lessons.jsonl');
const LEARNED = join(LESSON_DIR, 'learned.json');
const RUNS_DIR = join(DATA_DIR, 'agent-runs');
const URL = process.env.HINDSIGHT_URL || 'http://127.0.0.1:8888';
const BANK = process.env.HINDSIGHT_BANK || 'bonsai-tasks';

const learned = () => { try { return new Set(JSON.parse(readFileSync(LEARNED, 'utf8'))); } catch { return new Set(); } };
function markLearned(ids) {
  mkdirSync(LESSON_DIR, { recursive: true });
  const s = learned(); ids.forEach((i) => s.add(i));
  writeFileSync(LEARNED, JSON.stringify([...s], null, 1));
}

/** Save one lesson: locally always, and to Hindsight when it's running. Returns { saved, hindsight }. */
export async function saveLesson({ site, text, kind, ok, source }) {
  mkdirSync(LESSON_DIR, { recursive: true });
  const at = new Date().toISOString();
  appendFileSync(LESSONS, JSON.stringify({ at, site, kind, ok, source, text }) + '\n');
  try {
    const r = await fetch(`${URL}/v1/default/banks/${encodeURIComponent(BANK)}/memories`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ async: true, items: [{ content: text, timestamp: at,
        context: kind === 'manual' ? 'a person showed how to do this task by hand (trust these steps)' : 'outcome of an automated task run',
        tags: [`site:${site || 'none'}`, kind, ok ? 'success' : 'failure'] }] }),
    });
    return { saved: true, hindsight: r.ok };
  } catch { return { saved: true, hindsight: false }; }
}

/** Lesson text from a recipe recorded while a person posted by hand. */
export function lessonFromRecipe(recipe, { seconds } = {}) {
  const steps = (recipe.steps || []).map((s, i) => `${i + 1}. ${s.desc}${s.act === 'type' && s.text && s.text !== '$CAPTION' ? ` ("${String(s.text).slice(0, 60)}")` : ''}`);
  return [
    `How a person posts to ${recipe.site} by hand${seconds ? ` (took ${seconds}s)` : ''}:`,
    recipe.start ? `Start at ${recipe.start}.` : '',
    ...steps,
    recipe.success?.length ? `It worked when the page showed: ${recipe.success.slice(0, 3).map((t) => `"${t}"`).join(', ')}.` : '',
  ].filter(Boolean).join('\n').slice(0, 1800);
}

/** Lesson text from an automatic replay log (agent-runs/<dir>/log.json). */
export function lessonFromReplay(log) {
  const lines = (log.trail || []).map((l) => l.replace(/^\[\s*\d+s\]\s*/, ''));
  const failed = lines.find((l) => /-> (FAIL|ERROR)/i.test(l));
  const head = log.ok
    ? `Posting to ${log.site} from the recording WORKED.`
    : `Posting to ${log.site} from the recording FAILED${log.error ? `: ${log.error}` : ''}.${failed ? ` The step that broke: ${failed}` : ''}`;
  return [head, 'What happened:', ...lines.slice(-12)].join('\n').slice(0, 1800);
}

/** Learn from a manual recording right after it's made (teach mode calls this). */
export async function learnRecording({ recipe, rawFile, events = [] }) {
  const t = events.map((e) => e.t).filter(Boolean);
  const seconds = t.length > 1 ? Math.round((Math.max(...t) - Math.min(...t)) / 1000) : undefined;
  const text = lessonFromRecipe(recipe, { seconds });
  const r = await saveLesson({ site: recipe.site, text, kind: 'manual', ok: true, source: rawFile });
  if (rawFile) markLearned([basename(rawFile)]);
  return { ...r, text };
}

/** Learn from a replay run as soon as it finishes (replay.js calls this). */
export async function learnReplay(runDir, log) {
  const r = await saveLesson({ site: log.site, text: lessonFromReplay(log), kind: 'auto', ok: !!log.ok, source: runDir });
  markLearned([basename(runDir)]);
  return r;
}

/** Go through every manual recording and replay log that hasn't been learned yet. */
export async function learnFromLogs() {
  const done = learned(); const out = [];
  if (existsSync(REC_DIR)) {
    for (const f of readdirSync(REC_DIR).filter((f) => f.endsWith('.jsonl')).sort()) {
      if (done.has(f)) continue;
      const events = readFileSync(join(REC_DIR, f), 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
      const site = f.replace(/-\d{4}-\d\d-\d\dT.*$/, '');
      const recipe = buildRecipe(site, events);
      if (!recipe.steps.length) { markLearned([f]); continue; }
      const r = await learnRecording({ recipe, rawFile: join(REC_DIR, f), events });
      out.push({ log: f, site, kind: 'manual', steps: recipe.steps.length, hindsight: r.hindsight });
    }
  }
  if (existsSync(RUNS_DIR)) {
    for (const d of readdirSync(RUNS_DIR).filter((d) => /-replay-/.test(d)).sort()) {
      if (done.has(d)) continue;
      let log; try { log = JSON.parse(readFileSync(join(RUNS_DIR, d, 'log.json'), 'utf8')); } catch { markLearned([d]); continue; }
      if ((log.trail || []).some((l) => /DRY RUN/.test(l))) { markLearned([d]); continue; }   // test runs that didn't post teach nothing
      const r = await learnReplay(join(RUNS_DIR, d), log);
      out.push({ log: d, site: log.site, kind: 'auto', ok: !!log.ok, hindsight: r.hindsight });
    }
  }
  return out;
}

/** The saved lessons (newest first), optionally for one site. */
export function listLessons(site = null, limit = 50) {
  try {
    return readFileSync(LESSONS, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
      .filter((l) => !site || l.site === site).reverse().slice(0, limit);
  } catch { return []; }
}

// CLI
if (process.argv[1] && process.argv[1].endsWith('learn.js')) {
  if (process.argv[2] === '--list') {
    for (const l of listLessons(process.argv[3] || null)) console.log(`\n[${l.at}] ${l.site} ${l.kind} ${l.ok ? 'success' : 'failure'}\n${l.text}`);
  } else {
    const out = await learnFromLogs();
    console.log(out.length ? out.map((o) => `${o.kind.padEnd(6)} ${o.site.padEnd(10)} ${o.log}  -> hindsight ${o.hindsight ? 'ok' : 'off (kept locally)'}`).join('\n') : 'Nothing new to learn.');
  }
}
