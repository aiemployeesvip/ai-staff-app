// GUI-Owl, the hands and eyes: runs your owl_agent.py on THIS computer for approved tasks,
// one at a time, and records each step it prints (STEP … / OK / FAILED / ALL STEPS DONE.).
// Moving the mouse into a screen corner aborts it (GUI-Owl's own safety switch).
import { noteToolRun } from './agent/tools.js';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { config } from './config.js';
import { audit, db } from './db.js';

// owl_agent.py keeps the plan it just made here (owl_zoom_click.OUT_DIR + last_plan.json).
// We save the APPROVED steps with the task and write them back right before running,
// then run with --use-last-plan so GUI-Owl does exactly what was approved.
const LAST_PLAN = join(homedir(), 'owl_zoom_debug', 'last_plan.json');

let current = null;   // { taskId, proc, timer }
const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export const owlAvailable = () => existsSync(config.owlAgent) && existsSync(config.owlPython);
export const owlBusy = () => !!current;

function launch(args) {
  return spawn(config.owlPython, ['-u', config.owlAgent, ...args], {
    cwd: dirname(config.owlAgent), stdio: ['ignore', 'pipe', 'pipe'], detached: true,
    env: { ...process.env, PYTHONUNBUFFERED: '1', OWL_AUTOSTART: '0' },
  });
}

/** Show the steps GUI-Owl would take, without doing anything (owl_agent.py --plan). */
export function planOnly(command, timeoutMs = 120_000) {
  return new Promise((resolve, reject) => {
    if (!owlAvailable()) return reject(new Error('GUI-Owl agent not found. Check OWL_AGENT and OWL_PYTHON in server/.env.'));
    const p = launch([command, '--plan']);
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    const t = setTimeout(() => { try { process.kill(-p.pid, 'SIGKILL'); } catch {} reject(new Error('Planning took too long.')); }, timeoutMs);
    p.on('close', () => {
      clearTimeout(t);
      const start = out.indexOf('PLAN (from');
      const lines = start < 0 ? [] : out.slice(start).split('\n').slice(1);
      const steps = [];
      for (const l of lines) { const m = l.match(/^\s+\d+\.\s+(.*)$/); if (m) steps.push(m[1].trim()); else if (steps.length && l.trim()) break; }
      let plan = null;
      try { const saved = JSON.parse(readFileSync(LAST_PLAN, 'utf8')); if (saved.instruction === command) plan = saved.steps; } catch {}
      const notUnderstood = /aren't understood/.test(out);
      if (!steps.length || !plan) return reject(new Error(notUnderstood ? 'GUI-Owl didn’t understand some steps.' : 'GUI-Owl didn’t return a plan. ' + out.trim().split('\n').slice(-2).join(' ').slice(0, 200)));
      resolve({ steps, plan, notUnderstood });
    });
  });
}

/** Start the oldest queued computer task if nothing is running. */
export async function runNext() {
  if (current || !owlAvailable()) return;
  const task = await db.agentTasks.findOneAndUpdate(
    { status: 'queued', command: { $type: 'string' }, plan: { $type: 'array' } },
    { $set: { status: 'running', startedAt: new Date() }, $push: { steps: [clock(), 'GUI-Owl started on this computer'] } },
    { sort: { createdAt: 1 }, returnDocument: 'after' },
  );
  if (!task) return;
  const biz = await db.businesses.findOne({ _id: task.businessId });
  if (biz?.pausedAll) { await db.agentTasks.updateOne({ _id: task._id }, { $set: { status: 'stopped' } }); return; }

  try {
    mkdirSync(dirname(LAST_PLAN), { recursive: true });
    writeFileSync(LAST_PLAN, JSON.stringify({ instruction: task.command, steps: task.plan, again_of: null }, null, 2));
  } catch (e) {
    await db.agentTasks.updateOne({ _id: task._id }, { $set: { status: 'failed', error: `Couldn’t load the approved plan (${e.message})` } });
    return;
  }
  const proc = launch([task.command, '--use-last-plan']);
  const timer = setTimeout(() => stopTask(task._id, 'Took longer than the time limit'), config.owlMaxSecs * 1000);
  current = { taskId: String(task._id), proc, timer };
  let failed = '', step = '', buf = '', final = null;
  const push = (text) => db.agentTasks.updateOne({ _id: task._id }, { $push: { steps: [clock(), text.slice(0, 300)] } });

  const onLine = async (line) => {
    line = line.trim();
    if (!line) return;
    if (line.startsWith('PLAN (from') && !line.includes('saved plan')) {
      // GUI-Owl made a NEW plan instead of the approved one: stop before it touches anything.
      failed = 'GUI-Owl tried to use a different plan than the one you approved, so it was stopped.';
      final = 'failed';
      try { process.kill(-proc.pid, 'SIGKILL'); } catch {}
      return;
    }
    if (line.startsWith('STEP ')) { step = line.replace(/^STEP\s+\d+\/\d+:\s*/, ''); await push(step); }
    else if (line.startsWith('FAILED:')) { failed = `${step}: ${line.slice(7).trim()}`; await push(`Couldn’t: ${line.slice(7).trim()}`); }
    else if (line === 'ALL STEPS DONE.') final = 'done';
    else if (line.startsWith('ABORTED')) final = 'stopped';
    else if (line.startsWith('Stopping here')) final = 'failed';
  };
  proc.stdout.on('data', (d) => { buf += d; const lines = buf.split('\n'); buf = lines.pop(); lines.forEach(onLine); });
  proc.stderr.on('data', () => {});
  proc.on('close', async (code) => {
    clearTimeout(timer);
    const status = final || (code === 0 ? 'done' : code === 3 ? 'stopped' : 'failed');
    const t = await db.agentTasks.findOne({ _id: task._id });
    if (t?.status === 'running') {
      await db.agentTasks.updateOne({ _id: task._id }, { $set: {
        status, finishedAt: new Date(),
        needsYou: null,
        error: status === 'failed' ? (failed || 'GUI-Owl stopped without finishing.') : status === 'stopped' ? 'Stopped (mouse moved to a screen corner, or the task was stopped).' : null,
      }, $push: { steps: [clock(), status === 'done' ? 'All steps done ✓' : status === 'failed' ? 'Stopped: couldn’t finish' : 'Stopped'] } });
      await audit(task.businessId, 'GUI-Owl', `Computer task ${status}`, { command: task.command });
      // A finished computer task becomes a tool: next time the same task reuses this approved plan.
      if (status === 'done' || status === 'failed') noteToolRun({ name: `computer-${task.command}`, kind: 'computer', description: task.command,
        source: { command: task.command, plan: task.plan, planSteps: task.planSteps || [] } }, { ok: status === 'done', error: failed || null });
    }
    current = null;
    runNext().catch(() => {});
  });
}

export async function stopTask(taskId, why = 'Stopped by you') {
  await db.agentTasks.updateOne({ _id: taskId, status: { $in: ['queued', 'running', 'needs-you', 'approval'] } }, { $set: { status: 'stopped', error: why }, $push: { steps: [clock(), why] } });
  if (current && current.taskId === String(taskId)) {
    try { process.kill(-current.proc.pid, 'SIGTERM'); } catch {}
    const p = current.proc;
    setTimeout(() => { try { process.kill(-p.pid, 'SIGKILL'); } catch {} }, 5000);
  }
}

export async function stopAll(businessId) {
  const open = await db.agentTasks.find({ businessId, status: { $in: ['queued', 'running', 'needs-you', 'approval'] } }).toArray();
  for (const t of open) await stopTask(t._id, 'Stopped: whole team paused');
}
