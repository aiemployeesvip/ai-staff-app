// ============================================================================
//  Social Media Manager desktop app (Electron).   npm run desktop
//
//  Opens the web app in its own window, and lets the Connected apps page show real
//  site tabs (Instagram, Facebook, …) inside it. Each site keeps its own sign-in on
//  this computer (a separate, persistent browser profile per site), so people sign
//  in once. The AI can read a tab (its page text and sign-in state) and act in it at a human pace.
//
//  Safety: site tabs get NO access to the app or this computer (sandboxed, no
//  preload, no Node). Only the app's own window can control them, through the small
//  API in preload.cjs.
// ============================================================================
const { app, BrowserWindow, WebContentsView, dialog, ipcMain, nativeImage, session, shell } = require('electron');
const path = require('node:path');
const SITES = require('./sites.cjs');
const { runSteps, detectChallenge } = require('./automation.cjs');
const googleAuth = require('./google-auth.cjs');
const googleApi = require('./google-api.cjs');

// In a packaged build the app runs its own backend (the obfuscated build/server.mjs) which also serves
// the web UI, so there's no dev server. In development it points at Vite (:5173).
const PACKAGED = app.isPackaged;
// Windows groups taskbar buttons by this ID. Without it, running from source shows up as "Electron"
// (with its logo) instead of joining the pinned Social Media Manager shortcut. Same ID as build.appId (installer).
if (process.platform === 'win32') app.setAppUserModelId('vip.aiemployees.app');
// Renamed from "AI Staff": keep using the old data folder so existing sign-ins and settings stay.
app.setPath('userData', path.join(app.getPath('appData'), app.isPackaged ? 'AI Staff' : 'ai-staff-app'));
const PORT = Number(process.env.PORT || 8787);
const APP_URL = process.env.DESKTOP_URL || (PACKAGED ? `http://localhost:${PORT}` : 'http://localhost:5173');
const appOrigin = new URL(APP_URL).origin;
let serverProc = null;

// Start everything the packaged app needs (database, AI browser, backend), then resolve when the
// backend answers. Our files are placed next to the app by electron-builder (extraResources -> "app").
// `ui` drives the loading screen (splash.html); returns a list of problems (empty when all is well).
async function startPackagedBackend(ui) {
  const net = require('node:net');
  const up = (port) => new Promise((res) => { const sk = net.connect(port, '127.0.0.1'); sk.once('connect', () => { sk.destroy(); res(true); }); sk.once('error', () => res(false)); });
  if (await up(PORT)) return [];   // already running
  const problems = [];
  const appDir = path.join(process.resourcesPath, 'app');
  // Where server.mjs / services.cjs load mongodb, playwright-core, … from (see scripts/build-server.mjs).
  process.env.AI_STAFF_MODULES = path.join(process.resourcesPath, 'app.asar');
  const { startDatabase, startAiBrowser } = require(path.join(appDir, 'scripts', 'services.cjs'));

  // The first start downloads MongoDB; its downloader only reports progress on stdout, so watch that.
  ui.status('Starting the database…');
  const origWrite = process.stdout.write;
  process.stdout.write = function (chunk, ...rest) {
    const m = String(chunk).match(/Downloading MongoDB "[^"]*": ([\d.]+)% \(([\d.]+)mb \/ ([\d.]+)mb\)/);
    if (m) ui.progress({ pct: Number(m[1]), done: Number(m[2]), total: Number(m[3]) });
    return origWrite.call(this, chunk, ...rest);
  };
  try {
    const r = await startDatabase((m) => { console.log(m); if (/download/i.test(m)) ui.status('Downloading the database (first start only)…'); });
    if (r && r.ok === false) problems.push(`The database didn't start: ${r.error}`);
  } catch (e) { console.error('db', e); problems.push(`The database didn't start: ${e.message}`); }
  finally { process.stdout.write = origWrite; }
  ui.busy();

  ui.status('Opening the AI’s browser…');
  try {
    const r = await startAiBrowser((m) => console.log(m));
    if (r && r.ok === false) problems.push(r.error);
  } catch (e) { console.error('browser', e); problems.push(`The AI browser didn't start: ${e.message}`); }

  ui.status('Starting Social Media Manager…');
  const { spawn } = require('node:child_process');
  // The server's native deps (mongodb, playwright-core, …) are kept as real files (asarUnpack), so the
  // spawned Node process can require them via NODE_PATH.
  const unpackedModules = path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules');
  serverProc = spawn(process.execPath, [path.join(appDir, 'server.mjs')], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', STATIC_DIR: path.join(appDir, 'dist'), PORT: String(PORT), AI_STAFF_PACKAGED: '1', NODE_PATH: unpackedModules },
    stdio: 'inherit',
  });
  serverProc.on('exit', (code) => { if (code) console.error('server exited with code', code); });
  for (let i = 0; i < 160 && !(await up(PORT)); i++) await new Promise((r) => setTimeout(r, 250));
  if (!(await up(PORT))) problems.push('The Social Media Manager server didn’t start.');
  return problems;
}

let win = null;
const views = new Map();   // site id -> WebContentsView
let shown = null;          // id of the site tab on screen

// Addresses you set yourself (e.g. "Your website"), saved on this computer.
const fs = require('node:fs');
const customFile = () => path.join(app.getPath('userData'), 'site-addresses.json');
function customUrls() {
  try { return JSON.parse(fs.readFileSync(customFile(), 'utf8')); } catch { return {}; }
}

// Extra sites added for roles you create (Create a role → "add a site by its address").
const extrasFile = () => path.join(app.getPath('userData'), 'custom-sites.json');
function extraSites() {
  try { return JSON.parse(fs.readFileSync(extrasFile(), 'utf8')).filter((s) => /^custom-[a-z0-9-]{1,60}$/.test(s.id)); } catch { return []; }
}
const allSites = () => [...SITES, ...extraSites()];

const siteById = (id) => {
  const s = allSites().find((x) => x.id === id);
  if (!s) throw new Error(`Unknown site: ${id}`);
  return s.custom ? { ...s, url: customUrls()[id] || '' } : s;
};
// Sites with the same profile share one sign-in (one browser profile on this computer).
const partitionOf = (site) => `persist:site-${site.profile || site.id}`;
const sameProfile = (site) => allSites().filter((s) => (s.profile || s.id) === (site.profile || site.id)).map((s) => s.id);

/** A web address the app may open as a tab: http(s) and not the app itself. */
function checkAddress(url) {
  let u;
  try { u = new URL(String(url).trim().replace(/^(?!https?:\/\/)/, 'https://')); } catch { throw new Error('That isn’t a web address.'); }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) throw new Error('That isn’t a web address.');
  if (u.origin === appOrigin) throw new Error('That’s this app, not a website.');
  return u.href;
}

// Sites see a normal Chrome browser (some refuse sign-in if "Electron" is in the user agent).
const chromeUA = (ses) => ses.getUserAgent().replace(/\s(Electron|ai-staff-app)\/\S+/g, '');

function siteView(id) {
  if (views.has(id)) return views.get(id);
  const site = siteById(id);
  if (!site.url) throw new Error('Set the address first.');
  const ses = session.fromPartition(partitionOf(site));   // sign-ins stay on this computer
  ses.setUserAgent(chromeUA(ses));
  ses.setPermissionRequestHandler((wc, permission, done) => done(['clipboard-sanitized-write', 'fullscreen'].includes(permission)));
  const view = new WebContentsView({ webPreferences: {
    session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false,
    offscreen: process.env.DESKTOP_HIDDEN === '1',   // tests only: draw tabs without a window on screen
  } });
  const wc = view.webContents;
  // Pop-ups (e.g. "Log in with…") open in the same tab instead of a new window.
  wc.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) wc.loadURL(url); return { action: 'deny' }; });
  const report = () => send('sites:changed', { id, url: wc.getURL(), title: wc.getTitle(), canGoBack: wc.navigationHistory.canGoBack(), loading: wc.isLoading() });
  for (const ev of ['did-navigate', 'did-navigate-in-page', 'page-title-updated', 'did-start-loading', 'did-stop-loading']) wc.on(ev, report);
  // After a page loads, refresh the sign-in dot of every site sharing this sign-in.
  wc.on('did-stop-loading', async () => { for (const other of sameProfile(site)) send('sites:status', { id: other, status: await signedIn(other) }); });
  wc.loadURL(site.url);
  views.set(id, view);
  return view;
}

function send(channel, data) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, data);
}

async function signedIn(id) {
  const site = siteById(id);
  if (!site.cookie) return 'unknown';
  const cookies = await session.fromPartition(partitionOf(site)).cookies.get({ domain: site.cookie.domain });
  return cookies.some((c) => c.name === site.cookie.name && c.value) ? 'signed-in' : 'signed-out';
}

const toBounds = (r) => ({ x: Math.round(r.x), y: Math.round(r.y), width: Math.max(1, Math.round(r.width)), height: Math.max(1, Math.round(r.height)) });

function showSite(id, rect) {
  const view = siteView(id);
  for (const [other, v] of views) if (other !== id) v.setVisible(false);
  if (!win.contentView.children.includes(view)) win.contentView.addChildView(view);
  view.setBounds(toBounds(rect));
  view.setVisible(true);
  shown = id;
}

function hideSites() {
  for (const v of views.values()) v.setVisible(false);
  shown = null;
}

// ---------------------------------------------------------------- API for the app window (see preload.cjs)
// Only the app's own page may call these.
const fromApp = (e) => e.senderFrame && new URL(e.senderFrame.url).origin === appOrigin;
const handle = (channel, fn) => ipcMain.handle(channel, (e, ...args) => {
  if (!fromApp(e)) throw new Error('Not allowed');
  return fn(...args);
});

// Google, signed in the supported way (system browser + loopback + PKCE), not in a Site tab.
handle('google:connect', () => googleAuth.connect());
handle('google:status', () => googleAuth.status());
handle('google:disconnect', () => googleAuth.disconnect());
handle('google:call', (service, method, args) => googleApi.call(service, method, args));

// Add (or update) a site for a role you created. id must look like "custom-…".
handle('sites:addCustom', (id, name, url) => {
  if (!/^custom-[a-z0-9-]{1,60}$/.test(String(id))) throw new Error('Bad site id.');
  const href = checkAddress(url);
  const list = extraSites().filter((s) => s.id !== id);
  list.push({ group: 'Added by you', id, name: String(name || new URL(href).hostname).slice(0, 60), url: href });
  fs.mkdirSync(path.dirname(extrasFile()), { recursive: true });
  fs.writeFileSync(extrasFile(), JSON.stringify(list, null, 2));
  return href;
});

handle('sites:list', async () => Promise.all(allSites().map(async (s0) => {
  const s = siteById(s0.id);
  return { id: s.id, name: s.name, url: s.url, custom: !!s.custom, profile: s.profile || s.id, status: await signedIn(s.id), opened: views.has(s.id) };
})));
// Set the address of a site you choose yourself (e.g. "Your website").
handle('sites:setUrl', (id, url) => {
  const site = siteById(id);
  if (!site.custom) throw new Error('This site’s address is fixed.');
  const href = checkAddress(url);
  fs.mkdirSync(path.dirname(customFile()), { recursive: true });
  fs.writeFileSync(customFile(), JSON.stringify({ ...customUrls(), [id]: href }, null, 2));
  if (views.has(id)) views.get(id).webContents.loadURL(href);
  return href;
});
handle('sites:show', (id, rect) => { showSite(id, rect); return true; });
handle('sites:bounds', (rect) => { if (shown) views.get(shown).setBounds(toBounds(rect)); return true; });
handle('sites:hide', () => { hideSites(); return true; });
handle('sites:status', (id) => signedIn(id));
handle('sites:nav', (id, action) => {
  const wc = siteView(id).webContents;
  if (action === 'back' && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
  else if (action === 'reload') wc.reload();
  else if (action === 'home') wc.loadURL(siteById(id).url);
  return true;
});
// Open a site tab already pointed at a search. Deep-link URLs are far more reliable than clicking
// through the page's widgets, and Flights/Maps don't need a sign-in to search. Google Flights has no
// API at all, so this is the supported way to use it.
const SEARCH_URL = {
  googleflights: (q) => `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`,
  googlemaps: (q) => `https://www.google.com/maps/search/${encodeURIComponent(q)}`,
};
handle('sites:search', (id, query) => {
  const build = SEARCH_URL[id];
  const q = String(query || '').trim().slice(0, 300);
  if (!build || !q) throw new Error('That site has no search.');
  const href = build(q);
  const host = new URL(siteById(id).url).hostname;   // the deep-link must stay on the site's own host
  if (new URL(href).hostname !== host) throw new Error('Refused an off-site address.');
  siteView(id).webContents.loadURL(href);            // opens the tab if it isn't already
  return href;
});

// Signing out of one site signs out of every site sharing its profile (e.g. all the Google tabs).
handle('sites:signout', async (id) => {
  const site = siteById(id);
  await session.fromPartition(partitionOf(site)).clearStorageData();
  for (const other of sameProfile(site)) {
    if (views.has(other)) views.get(other).webContents.loadURL(siteById(other).url);
    send('sites:status', { id: other, status: await signedIn(other) });
  }
  return signedIn(id);
});

/** Screenshot a tab. Falls back to Chrome's own screenshot when the window is hidden or minimized
 *  (so the AI can still look while you use the app minimized). */
async function screenshot(wc) {
  try {
    const img = await wc.capturePage();
    if (!img.isEmpty()) return img;
  } catch { /* window not on screen: use the fallback */ }
  const dbg = wc.debugger;
  const attached = dbg.isAttached();
  if (!attached) dbg.attach('1.3');
  try {
    const shot = dbg.sendCommand('Page.captureScreenshot', { format: 'jpeg', quality: 85, captureBeyondViewport: false });
    const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('The tab isn’t being drawn. Bring the app window onto the screen (not minimized) and try again.')), 8000));
    const { data } = await Promise.race([shot, timeout]);
    return nativeImage.createFromBuffer(Buffer.from(data, 'base64'));
  } finally {
    if (!attached) dbg.detach();
  }
}

// The AI looks at a tab by reading the page itself — no GUI-Owl, no vision model.
handle('sites:look', async (id) => {
  const view = views.get(id);
  if (!view) throw new Error('Open the tab first.');
  const wc = view.webContents;
  const site = siteById(id);
  const info = await wc.executeJavaScript(`(() => {
    const t = (document.body ? document.body.innerText : '').replace(/\\s+/g, ' ').trim();
    const heading = (document.querySelector('h1, h2')?.innerText || '').replace(/\\s+/g, ' ').trim();
    return { heading, snippet: t.slice(0, 400) };
  })()`, true).catch(() => ({ heading: '', snippet: '' }));
  const status = await signedIn(id);
  const challenge = await detectChallenge(wc);
  let host = site.name; try { host = new URL(wc.getURL()).hostname.replace(/^www\./, ''); } catch { /* keep name */ }
  const lines = [`${site.name} (${host}).`,
    status === 'signed-in' ? 'You appear to be signed in.' : status === 'signed-out' ? 'You are not signed in here.' : 'Sign-in status is unknown for this site.'];
  if (challenge) lines.push(challenge === 'captcha' ? 'A CAPTCHA / “are you human” check is on the page.' : challenge === 'login' ? 'A login form is showing.' : 'A verification-code prompt is showing.');
  if (info.heading) lines.push(`On screen: ${info.heading}.`);
  const text = lines.join(' ') + (info.snippet ? `\n\n${info.snippet}` : '');
  let thumbnail;
  try { const image = await screenshot(wc); if (!image.isEmpty()) thumbnail = `data:image/jpeg;base64,${image.resize({ width: 360 }).toJPEG(70).toString('base64')}`; } catch { /* no thumbnail is fine */ }
  return { text, thumbnail };
});

// Run approved steps in a site tab, human-paced, stopping for logins/CAPTCHAs (the app then raises an approval).
handle('sites:run', async (id, steps) => {
  const view = siteView(id);
  return runSteps(view, Array.isArray(steps) ? steps : [], {
    onStep: (i, step) => send('sites:run:step', { id, i, action: step.action }),
  });
});
// Check a single tab for anything that needs a person right now (login / CAPTCHA / code).
handle('sites:challenge', async (id) => (views.has(id) ? detectChallenge(views.get(id).webContents) : null));

// ---------------------------------------------------------------- staying signed in
// The sign-ins live in userData/Partitions (one folder per profile). Backing them up protects
// against losing every sign-in to a reinstall or a new computer; nothing leaves this machine.
const partitionsDir = () => path.join(app.getPath('userData'), 'Partitions');

async function flushAll() {
  for (const p of new Set(allSites().map(partitionOf))) {
    try { await session.fromPartition(p).cookies.flushStore(); } catch { /* keep going */ }
  }
}

// Write cookies to disk, then copy the Partitions folder somewhere safe (a folder you pick).
async function backupSessions(destDir) {
  if (!destDir) {
    const r = await dialog.showOpenDialog(win, { title: 'Choose a folder to save your sign-ins', buttonLabel: 'Save sign-ins here', properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return { canceled: true };
    destDir = r.filePaths[0];
  }
  const src = partitionsDir();
  if (!fs.existsSync(src) || !fs.readdirSync(src).length) throw new Error('No sign-ins to back up yet. Sign in to a site first.');
  await flushAll();
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const dest = path.join(destDir, `ai-staff-sign-ins-${stamp}`);
  fs.cpSync(src, dest, { recursive: true });
  return { path: dest, count: fs.readdirSync(dest).filter((n) => n.startsWith('site-')).length };
}

// Copy a saved Partitions folder back in. Needs a restart to take effect.
async function restoreSessions(srcDir) {
  if (!srcDir) {
    const r = await dialog.showOpenDialog(win, { title: 'Choose a saved sign-ins folder', buttonLabel: 'Restore from here', properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return { canceled: true };
    srcDir = r.filePaths[0];
  }
  let from = srcDir;
  const hasParts = (d) => { try { return fs.readdirSync(d).some((n) => n.startsWith('site-')); } catch { return false; } };
  if (!hasParts(from)) {
    const inner = fs.readdirSync(from).find((n) => n.startsWith('ai-staff-sign-ins-') && hasParts(path.join(from, n)));
    if (inner) from = path.join(from, inner);
  }
  if (!hasParts(from)) throw new Error('That folder doesn’t look like a sign-ins backup.');
  const dest = partitionsDir();
  fs.mkdirSync(dest, { recursive: true });
  let restored = 0;
  for (const n of fs.readdirSync(from).filter((x) => x.startsWith('site-'))) {
    fs.cpSync(path.join(from, n), path.join(dest, n), { recursive: true });
    restored++;
  }
  return { restored, needsRestart: true };
}

// Keep sign-ins from going idle: quietly reload the sites you're signed in to (one per shared profile).
async function refreshSessions(ids) {
  const wanted = Array.isArray(ids) && ids.length ? ids : allSites().map((s) => s.id);
  const seen = new Set();
  const targets = [];
  for (const id of wanted) {
    const site = siteById(id);
    if (!site.cookie || !site.url) continue;
    const part = partitionOf(site);
    if (seen.has(part)) continue;                 // one refresh per shared sign-in
    if (await signedIn(id) !== 'signed-in') continue;
    seen.add(part);
    targets.push(site);
  }
  let refreshed = 0;
  for (const site of targets) {
    if (views.has(site.id)) { views.get(site.id).webContents.reload(); refreshed++; continue; }
    const ses = session.fromPartition(partitionOf(site));
    ses.setUserAgent(chromeUA(ses));
    const v = new WebContentsView({ webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, offscreen: true } });
    try {
      await new Promise((resolve) => {
        const fin = () => { clearTimeout(t); resolve(); };
        const t = setTimeout(fin, 8000);
        v.webContents.once('did-stop-loading', fin);
        v.webContents.loadURL(site.url).catch(fin);
      });
      refreshed++;
    } finally { try { v.webContents.close(); } catch { /* already gone */ } }
    await new Promise((r) => setTimeout(r, 400));
  }
  await checkStatuses(true);
  return { refreshed };
}

// Watch for sign-ins dropping out, so the app can nudge you to sign in again before a task fails.
let lastStatus = {};
let statusTimer = null;
async function checkStatuses(emitAll) {
  for (const s of allSites()) {
    if (!siteById(s.id).cookie) continue;
    let st;
    try { st = await signedIn(s.id); } catch { continue; }
    if (emitAll || lastStatus[s.id] !== st) {
      send('sites:status', { id: s.id, status: st });
      if (lastStatus[s.id] === 'signed-in' && st === 'signed-out') send('sites:needslogin', { id: s.id, name: s.name });
    }
    lastStatus[s.id] = st;
  }
}

handle('sites:backup', (destDir) => backupSessions(destDir));
handle('sites:restore', (srcDir) => restoreSessions(srcDir));
handle('sites:refresh', (ids) => refreshSessions(ids));
handle('app:relaunch', () => { app.relaunch(); app.exit(0); });

// Automatic keep-alive: once a day, quietly refresh signed-in accounts so they don't go idle. On by default,
// with a toggle on the Sign-ins page. Only runs while the app is open; it never stores passwords or pings secretly.
const DAY_MS = 24 * 60 * 60 * 1000;
const keepaliveFile = () => path.join(app.getPath('userData'), 'keepalive.json');
function readKeepalive() {
  try { return { enabled: true, lastRun: null, ...JSON.parse(fs.readFileSync(keepaliveFile(), 'utf8')) }; } catch { return { enabled: true, lastRun: null }; }
}
function writeKeepalive(obj) {
  try { fs.mkdirSync(path.dirname(keepaliveFile()), { recursive: true }); fs.writeFileSync(keepaliveFile(), JSON.stringify(obj, null, 2)); } catch { /* best effort */ }
}
let keepaliveTimer = null, keepaliveCatchup = null;
function clearKeepalive() { if (keepaliveTimer) clearInterval(keepaliveTimer); if (keepaliveCatchup) clearTimeout(keepaliveCatchup); keepaliveTimer = keepaliveCatchup = null; }
async function runAutoRefresh() {
  try { await refreshSessions(); } catch { /* ignore */ }
  writeKeepalive({ ...readKeepalive(), lastRun: new Date().toISOString() });
  send('sites:keepalive', readKeepalive());
}
function scheduleKeepalive() {
  clearKeepalive();
  const cfg = readKeepalive();
  if (!cfg.enabled) return;
  const due = !cfg.lastRun || (Date.now() - new Date(cfg.lastRun).getTime()) > 20 * 60 * 60 * 1000;
  const firstDelay = Number(process.env.KEEPALIVE_DELAY_MS || (due ? 90_000 : DAY_MS));   // small catch-up after launch if a day has passed
  keepaliveCatchup = setTimeout(runAutoRefresh, firstDelay);
  keepaliveTimer = setInterval(runAutoRefresh, DAY_MS);
}
handle('sites:keepalive:get', () => readKeepalive());
handle('sites:keepalive:set', (enabled) => { writeKeepalive({ ...readKeepalive(), enabled: !!enabled }); scheduleKeepalive(); return readKeepalive(); });

// ---------------------------------------------------------------- window
function createWindow({ load = true } = {}) {
  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 980, minHeight: 640, title: 'Social Media Manager', show: process.env.DESKTOP_HIDDEN !== '1',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  // The app window only ever shows the app; other links open in the normal browser.
  win.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== appOrigin) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('did-fail-load', (e, code, desc, url) => {
    if (url && url.startsWith(appOrigin)) {
      win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<body style="font:15px system-ui;padding:40px;color:#16181D;background:#F6F5F2">
        <h2>Can’t reach the app at ${APP_URL}</h2>` + (PACKAGED
          ? `<p>The app’s background service isn’t running. Close Social Media Manager and open it again.</p></body>`
          : `<p>Start it first in another terminal, then press Ctrl+R here:</p>
        <pre style="background:#fff;padding:12px;border-radius:8px">npm run dev</pre></body>`)));
    }
  });
  win.on('closed', () => { win = null; views.clear(); shown = null; if (statusTimer) clearInterval(statusTimer); statusTimer = null; clearKeepalive(); });
  if (load) loadApp();
}

function loadApp() {
  if (!win || win.isDestroyed()) return;
  win.loadURL(APP_URL + (process.env.DESKTOP_START || ''));   // e.g. "#/apps" opens Connected apps
  // Re-check sign-in status in the background so the app can nudge before a session actually fails.
  win.webContents.once('did-finish-load', () => { checkStatuses(true).catch(() => {}); });
  statusTimer = setInterval(() => checkStatuses(false).catch(() => {}), 5 * 60 * 1000);
  scheduleKeepalive();
}

// The installed app shows a loading screen right away while the database / browser / server start
// (the first start downloads the database, which takes a few minutes).
async function startPackaged() {
  createWindow({ load: false });
  const splashReady = win.loadFile(path.join(__dirname, 'splash.html')).catch(() => {});
  const call = (fn, ...args) => {
    splashReady.then(() => {
      if (win && !win.isDestroyed()) win.webContents.executeJavaScript(`window.${fn} && window.${fn}(...${JSON.stringify(args)})`).catch(() => {});
    });
  };
  let lastPct = -1;
  const ui = {
    status: (text) => call('setStatus', text),
    busy: () => call('setBusy'),
    progress: (p) => { if (Math.floor(p.pct) !== lastPct) { lastPct = Math.floor(p.pct); call('setProgress', p); } },
  };
  let problems;
  try { problems = await startPackagedBackend(ui); } catch (e) { console.error('backend start:', e); problems = [e.message]; }
  const serverDown = problems.some((p) => p.includes('server'));
  if (serverDown) {
    call('setError', 'Social Media Manager couldn’t start', [...problems, 'Check your internet connection, then close this window and open Social Media Manager again.']);
    return;
  }
  if (problems.length) console.error('startup problems:', problems);   // e.g. no Chrome: the app itself can still open
  await splashReady;
  loadApp();
}

// Only one copy: clicking the launcher again just brings the open window to the front.
// Exit code 3 tells scripts/start-app.mjs "another Social Media Manager window is open" (not a failed start).
if (!app.requestSingleInstanceLock()) {
  console.log('Social Media Manager is already open; bringing that window to the front.');
  app.exit(3);
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  app.whenReady().then(() => (PACKAGED ? startPackaged() : createWindow()));
}
app.on('before-quit', () => { try { serverProc?.kill(); } catch { /* */ } });
app.on('window-all-closed', () => app.quit());
