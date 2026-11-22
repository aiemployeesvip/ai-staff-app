// Starts the two things the app needs on any computer (Windows, Mac or Linux), with nothing installed
// by hand:
//   1. the database   -- an existing MongoDB on :27017, a `mongod` you installed, or one the app downloads
//                        itself the first time (kept in the app's data folder)
//   2. the AI browser -- Google Chrome (or Microsoft Edge) with its own profile and remote control on :9222.
//                        It's the browser the AI posts and reads messages in; you sign in to your sites there.
import { spawn, spawnSync } from 'node:child_process';
import { connect } from 'node:net';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import { DATA_DIR } from '../server/config.js';

export const isUp = (port) => new Promise((resolve) => {
  const s = connect(port, '127.0.0.1');
  s.once('connect', () => { s.destroy(); resolve(true); });
  s.once('error', () => resolve(false));
});
async function waitFor(port, secs) {
  for (let i = 0; i < secs * 4; i++) { if (await isUp(port)) return true; await sleep(250); }
  return false;
}
const onPath = (cmd) => spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { stdio: 'ignore' }).status === 0;

// ---------------------------------------------------------------- database
let memServer = null;   // kept alive while the app runs
export async function startDatabase(log = console.log) {
  if (await isUp(27017)) return { ok: true, how: 'already running' };
  const dbPath = join(DATA_DIR, 'mongo');
  mkdirSync(dbPath, { recursive: true });
  mkdirSync(join(DATA_DIR, 'logs'), { recursive: true });
  // A MongoDB you installed yourself (Linux setup used ~/.local/opt).
  // Also the copy the app downloaded on an earlier run: start it directly. Going back through
  // mongodb-memory-server can re-download the whole archive (~600 MB) when a stale download lock is left
  // behind (e.g. the app was closed while the database was starting).
  const binDir = process.env.MONGOMS_DOWNLOAD_DIR || join(DATA_DIR, 'mongodb-binaries');
  let downloaded = [];
  try { downloaded = readdirSync(binDir).filter((f) => /^mongod-[^.]+(\.\d+)*(\.exe)?$/i.test(f) && (process.platform !== 'win32' || /\.exe$/i.test(f))).sort().reverse().map((f) => join(binDir, f)); } catch { /* none yet */ }
  const candidates = [process.env.MONGOD, join(homedir(), '.local/opt/mongodb-9.0.4/bin/mongod'), ...downloaded].filter(Boolean);
  let mongod = candidates.find((p) => existsSync(p)) || (onPath('mongod') ? 'mongod' : null);
  if (mongod) {
    const p = spawn(mongod, ['--dbpath', dbPath, '--bind_ip', '127.0.0.1', '--port', '27017', '--logpath', join(DATA_DIR, 'logs', 'mongod.log')], { detached: true, stdio: 'ignore', windowsHide: true });
    p.unref();
    if (await waitFor(27017, 30)) return { ok: true, how: 'mongod' };
  }
  // None installed: the app downloads a private copy the first time (about 100 MB), then reuses it.
  log('Setting up the database (first time only: downloading it, about 600 MB)…');
  try {
    const { MongoMemoryServer } = await import('mongodb-memory-server-core');
    process.env.MONGOMS_DOWNLOAD_DIR = process.env.MONGOMS_DOWNLOAD_DIR || join(DATA_DIR, 'mongodb-binaries');
    memServer = await MongoMemoryServer.create({ instance: { port: 27017, ip: '127.0.0.1', dbPath, storageEngine: 'wiredTiger' } });
    return { ok: true, how: 'bundled' };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
export async function stopDatabase() { try { await memServer?.stop({ doCleanup: false }); } catch { /* */ } }

// ---------------------------------------------------------------- AI browser
function findBrowser() {
  if (process.env.AI_BROWSER && existsSync(process.env.AI_BROWSER)) return process.env.AI_BROWSER;
  if (process.platform === 'win32') {
    const roots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
    for (const r of roots) for (const rel of ['Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe']) {
      const p = join(r, rel); if (existsSync(p)) return p;
    }
    return null;
  }
  if (process.platform === 'darwin') {
    for (const p of ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']) if (existsSync(p)) return p;
    return null;
  }
  for (const c of ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser', 'microsoft-edge']) if (onPath(c)) return c;
  return null;
}
export const AI_BROWSER_PROFILE = join(DATA_DIR, 'ai-browser');
export async function startAiBrowser(log = console.log, { firstUrl = 'https://www.textnow.com/messaging' } = {}) {
  if (await isUp(9222)) return { ok: true, how: 'already running' };
  const exe = findBrowser();
  if (!exe) return { ok: false, error: 'Google Chrome is not installed. Install Chrome (google.com/chrome), then start the app again.' };
  mkdirSync(AI_BROWSER_PROFILE, { recursive: true });
  // Its own profile (your normal Chrome is untouched) and the remote-control port the app uses.
  const p = spawn(exe, [
    `--user-data-dir=${AI_BROWSER_PROFILE}`, '--remote-debugging-port=9222', '--no-first-run', '--no-default-browser-check',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', firstUrl,
  ], { detached: true, stdio: 'ignore', windowsHide: false });
  p.unref();   // keeps running after the app closes, so your sign-ins and TextNow stay up
  if (await waitFor(9222, 30)) { log('AI browser is open.'); return { ok: true, how: 'started' }; }
  return { ok: false, error: "The AI browser didn't start." };
}
