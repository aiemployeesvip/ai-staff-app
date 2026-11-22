// TASK MEMORY for Bonsai, backed by Hindsight running locally (127.0.0.1:8888, started by
// ~/.local/share/hindsight/start.sh). The goal is better task completion, not chat:
//   - recordRun()  after every task run (Bonsai-driven or a recorded replay): what the task was, the site,
//                  whether it worked, why it failed, and the steps. Saved in the background.
//   - lessonsFor() before Bonsai works on a task: the most relevant past outcomes for that task/site,
//                  as a few short lines that go into Bonsai's prompt.
// Hindsight uses the same local Bonsai to pull facts out of each run and searches them with small CPU
// models. Nothing leaves this computer. If Hindsight isn't running, both quietly do nothing.
const URL = process.env.HINDSIGHT_URL || 'http://127.0.0.1:8888';
const BANK = process.env.HINDSIGHT_BANK || 'bonsai-tasks';
const base = `${URL}/v1/default/banks/${encodeURIComponent(BANK)}`;
const post = (path, body, ms) => fetch(`${base}${path}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(ms), body: JSON.stringify(body),
});

/** Past lessons for this task (and site), as short lines. [] if none or Hindsight is down. */
export async function lessonsFor(task, { site = null, limit = 4 } = {}) {
  try {
    const res = await post('/memories/recall', {
      query: `How to complete this task${site ? ` on ${site}` : ''}: ${String(task).slice(0, 300)}. What worked, what failed and why?`,
      budget: 'low', max_tokens: 400,
      ...(site ? { tags: [`site:${site}`], tags_match: 'any' } : {}),
    }, 4000);
    if (!res.ok) return [];
    const d = await res.json();
    return (d.results || []).map((r) => String(r.text || '').slice(0, 220)).filter(Boolean).slice(0, limit);
  } catch { return []; }
}

/** Save how a task run went (queued in Hindsight; returns right away). trail = the run's log lines. */
export async function recordRun({ task, site = null, ok, error = null, trail = [], at = new Date() }) {
  const steps = trail.filter((l) => !/^\s*\[\s*\d+s\]\s*$/.test(l)).slice(-14).map((l) => l.replace(/^\[\s*\d+s\]\s*/, '')).join('\n');
  const content = [
    `Task: ${task}${site ? ` (site: ${site})` : ''}`,
    `Result: ${ok ? 'SUCCEEDED' : `FAILED${error ? ` -- ${error}` : ''}`}`,
    steps ? `Steps:\n${steps}` : '',
  ].filter(Boolean).join('\n').slice(0, 1800);
  try {
    await post('/memories', {
      async: true,
      items: [{ content, context: 'outcome of an automated browser task run', timestamp: at.toISOString(),
        tags: [site ? `site:${site}` : 'site:none', ok ? 'success' : 'failure'] }],
    }, 4000);
  } catch { /* memory is best-effort */ }
}

/** Prompt block with the lessons ('' if none). */
export function lessonsBlock(lessons) {
  return lessons.length ? `LESSONS FROM PAST RUNS (follow them):\n${lessons.map((l) => `- ${l}`).join('\n')}` : '';
}
