#!/usr/bin/env node
// One command for everything:  npm run app
// Starts MongoDB (if needed), the backend, the website, then opens the desktop app.
// Close the desktop window (or press Ctrl+C here) to stop it all.
import { spawn, spawnSync } from 'node:child_process';
import { connect } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { startDatabase, startAiBrowser, stopDatabase } from './services.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// The Electron program for this system (electron.exe on Windows).
const ELECTRON = createRequire(import.meta.url)('electron');
const running = [];
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;   // set inside VS Code; it would stop Electron from opening a window

const isUp = (port) => new Promise((resolve) => {
  const s = connect(port, '127.0.0.1');
  s.once('connect', () => { s.destroy(); resolve(true); });
  s.once('error', () => resolve(false));
});
async function waitFor(port, name, secs = 40) {
  for (let i = 0; i < secs * 4; i++) { if (await isUp(port)) return true; await sleep(250); }
  console.log(`✗ ${name} didn’t start on port ${port}.`);
  return false;
}
function start(name, cmd, args) {
  const p = spawn(cmd, args, { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const tag = (d) => String(d).split('\n').filter(Boolean).forEach((l) => console.log(`[${name}] ${l}`));
  p.stdout.on('data', tag); p.stderr.on('data', tag);
  running.push(p);
  return p;
}
let stopping = false;
function stopAll() {
  if (stopping) return;
  stopping = true;
  console.log('Stopping…');
  for (const p of running) { try { p.kill('SIGTERM'); } catch {} }
  // Give everything a moment to close, then force anything still running.
  stopDatabase();
  setTimeout(() => { for (const p of running) { if (p.exitCode === null) { try { p.kill('SIGKILL'); } catch {} } } process.exit(0); }, 3000);
}
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

// Ubuntu blocks Chrome's normal sandbox for apps, so Electron needs its chrome-sandbox helper owned by
// root with the setuid bit. Without it the window crashes at once. Say so clearly instead of failing silently.
if (process.platform === 'linux') {
  const helper = join(ROOT, 'node_modules/electron/dist/chrome-sandbox');
  const { statSync, readFileSync } = await import('node:fs');
  let restricted = false;
  try { restricted = readFileSync('/proc/sys/kernel/apparmor_restrict_unprivileged_userns', 'utf8').trim() === '1'; } catch {}
  let ok = false;
  try { const s = statSync(helper); ok = s.uid === 0 && (s.mode & 0o4000) !== 0; } catch {}
  if (restricted && !ok) {
    const fix = `sudo chown root:root ${helper}\nsudo chmod 4755 ${helper}`;
    console.log(`✗ The desktop app can't start until its sandbox helper is set up. Run once in a terminal:\n${fix}`);
    spawnSync('notify-send', ['-u', 'critical', '-i', join(ROOT, 'desktop/icon.png'), 'Social Media Manager needs a one-time setup',
      `Open a terminal and run:\n${fix}\nThen click the icon again.`]);
    process.exit(1);
  }
}

// Already open? (e.g. the desktop icon clicked twice) Just bring the window to the front and stop here.
if (await isUp(5173) && process.platform !== 'win32' && spawnSync('pgrep', ['-f', 'desktop/main.cjs']).status === 0) {
  spawn(ELECTRON, [join(ROOT, 'desktop/main.cjs')], { cwd: ROOT, env, stdio: 'ignore', detached: true }).unref();
  process.exit(0);
}

// 1. Database (starts one, or downloads a private copy the first time)
{
  const r = await startDatabase();
  if (!r.ok) console.log(`✗ The database didn't start (${r.error}). Live features (sign-in, posting, messages) won't work.`);
}
// 1b. The AI browser (Chrome with its own profile) -- where the AI posts and reads your messages
{
  const r = await startAiBrowser();
  if (!r.ok) console.log(`✗ ${r.error}`);
}
// 2. Backend (skip if one is already running)
if (!(await isUp(8787))) { start('server', process.execPath, ['server/index.js']); await waitFor(8787, 'The backend'); }
// 3. Website
env.BROWSER = 'none';   // don't also open the website in your normal browser
if (!(await isUp(5173))) { start('web', process.execPath, ['node_modules/vite/bin/vite.js']); if (!(await waitFor(5173, 'The website'))) stopAll(); }
// 4. Desktop app, opened on My team
console.log('Opening the desktop app…');
env.DESKTOP_START = '#/member/zoe';
// If the window quits within a few seconds without saying another copy is open (exit code 3), it didn't
// really start. Seen on Windows when reopening right after closing: the last window's helper processes
// are still finishing, so the new one hands off to them and exits quietly. Keep retrying for ~20 s.
const openDesktop = (triesLeft) => {
  const startedAt = Date.now();
  const desktop = start('desktop', ELECTRON, [join(ROOT, 'desktop/main.cjs')]);
  desktop.on('exit', (code, signal) => {
    if (!stopping && triesLeft > 0 && code !== 3 && Date.now() - startedAt < 8000) {
      console.log(`The desktop window closed right after opening (exit ${code ?? signal}); trying again…`);
      setTimeout(() => openDesktop(triesLeft - 1), 3000);
      return;
    }
    stopAll();
  });
};
openDesktop(6);
