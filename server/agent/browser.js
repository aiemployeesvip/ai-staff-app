// Attach to the persistent, already-signed-in Chrome profile (the posting Chrome on the CDP port).
// We attach instead of launching, so there's no navigator.webdriver flag. Closing the connection
// only disconnects -- Chrome and any tab we opened stay open.
import { chromium } from 'playwright-core';
import { config } from '../config.js';

export async function connect() {
  try { return await chromium.connectOverCDP(config.posterCdp, { timeout: 10_000 }); }
  catch { throw new Error('Could not reach the posting Chrome. Open the "AI Posting Browser" from the desktop.'); }
}

// hidden (default): the work happens in its own minimized window, so you don't have to watch it.
// Minimized pages normally think they're hidden and stop rendering, so we tell them they're visible
// and focused.
const claimed = new WeakSet();   // pages a newTab call has already taken (parallel posting)

// bounds ({ left, top, width, height }): open in its OWN window placed exactly there -- used by the
// live "split screen" demo so each site posts in its own quarter of the screen.
export async function newTab(browser, { hidden = true, bounds = null } = {}) {
  const ctx = browser.contexts()[0];
  if (!ctx) throw new Error('No Chrome window is open.');
  if (!hidden && !bounds) { const p = await ctx.newPage(); await p.bringToFront().catch(() => {}); return p; }
  const cdp = await browser.newBrowserCDPSession();
  // Several windows may open at once (parallel posting), each from its own connection, so "the next
  // new page" can be someone else's. Find OUR page by its target id -- only looking at blank pages
  // nobody has claimed (never poking your own open tabs, which can hang Playwright).
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', newWindow: true, background: !bounds });
  let page = null;
  for (let i = 0; i < 60 && !page; i++) {
    for (const p of ctx.pages()) {
      if (claimed.has(p) || p.url() !== 'about:blank') continue;
      const s = await ctx.newCDPSession(p).catch(() => null);
      const info = s && await Promise.race([s.send('Target.getTargetInfo').catch(() => null), new Promise((r) => setTimeout(() => r(null), 2000))]);
      s?.detach().catch(() => {});
      if (info?.targetInfo?.targetId === targetId) { page = p; claimed.add(p); break; }
    }
    if (!page) await new Promise((r) => setTimeout(r, 200));
  }
  if (!page) throw new Error('The new window did not open.');
  try {
    const { windowId } = await cdp.send('Browser.getWindowForTarget', { targetId });
    page.__windowId = windowId;
    page.__targetId = targetId;   // lets the live demo minimize this window later
    if (bounds) {
      await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
      await cdp.send('Browser.setWindowBounds', { windowId, bounds: { left: Math.round(bounds.left), top: Math.round(bounds.top), width: Math.round(bounds.width), height: Math.round(bounds.height) } });
    } else {
      await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } });
    }
  } catch { /* fine if it can't place/minimize */ }
  await page.addInitScript(() => {
    try {
      Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
      Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
      document.hasFocus = () => true;
    } catch { /* */ }
  });
  try {
    const s = await ctx.newCDPSession(page);
    await s.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await s.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => {});
    page.__keepAwake = s;   // keep the session alive for the life of the page
  } catch { /* */ }
  return page;
}

/** Split the screen into n tiles (2x2 for four sites). Reads the usable screen area from Chrome. */
// The usable desktop area (screen minus top bar/dock), from the window manager. Not from a Chrome tab:
// the TextNow tab fakes a 1400x900 screen.
async function workArea() {
  const { execFileSync } = await import('node:child_process');
  if (process.platform === 'win32') {
    // Windows: the primary screen's working area (minus the taskbar).
    try {
      const out = execFileSync('powershell.exe', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.Windows.Forms; $a=[System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea; "$($a.X),$($a.Y),$($a.Width),$($a.Height)"'], { timeout: 8000, windowsHide: true }).toString().trim();
      const [x, y, w, h] = out.split(',').map((v) => parseInt(v, 10));
      if (w > 400 && h > 300) return { x, y, w, h };
    } catch { /* default */ }
    return { x: 0, y: 0, w: 1920, h: 1040 };
  }
  const env = { ...process.env, DISPLAY: process.env.DISPLAY || ':0' };
  try {
    const out = execFileSync('xprop', ['-root', '_NET_WORKAREA'], { env, timeout: 3000 }).toString();
    const [x, y, w, h] = (out.split('=')[1] || '').split(',').map((v) => parseInt(v, 10));
    if (w > 400 && h > 300) return { x, y, w, h };
  } catch { /* try the next way */ }
  try {
    const m = execFileSync('xdpyinfo', [], { env, timeout: 3000 }).toString().match(/dimensions:\s+(\d+)x(\d+)/);
    if (m) return { x: 0, y: 0, w: +m[1], h: +m[2] };
  } catch { /* default */ }
  return { x: 0, y: 0, w: 1920, h: 1080 };
}

export async function screenTiles(n) {
  const area = await workArea();
  const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
  const w = Math.floor(area.w / cols), h = Math.floor(area.h / rows);
  return Array.from({ length: n }, (_, i) => ({ left: area.x + (i % cols) * w, top: area.y + Math.floor(i / cols) * h, width: w, height: h }));
}
