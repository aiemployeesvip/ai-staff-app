// The poster: posts to a social network by driving your REAL Chrome over CDP (the same Chrome the
// TextNow watcher attaches to). Because we connect to your already-running browser instead of launching
// one, there is no `navigator.webdriver` flag and no automation switches -- it's your genuine, logged-in
// session. It drives the page's DOM (not screen pixels), so it never touches your mouse and works minimized.
//
// Each platform has EXPLICIT coded steps. When a platform shows a login wall or the composer isn't where
// we expect, we STOP and report it -- we never click around blindly on your real accounts.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { config, DATA_DIR } from './config.js';
import { clickWhere, confirm, visionAvailable } from './vision.js';

const SHOTS_DIR = join(DATA_DIR, 'poster-shots');
const slug = (s) => String(s).replace(/[^a-z0-9]+/gi, '-').slice(0, 28).replace(/^-|-$/g, '');

// ---- human-like pacing: real people pause, read, and type unevenly.
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a));
const pause = (page, a = 700, b = 1600) => page.waitForTimeout(rnd(a, b));
async function typeHuman(page, locator, text) {
  await locator.click();
  await pause(page, 400, 900);
  for (const ch of text) {
    await page.keyboard.type(ch, { delay: rnd(45, 140) });
    if (ch === ' ' && Math.random() < 0.15) await page.waitForTimeout(rnd(120, 400));   // mid-sentence beats
  }
  await pause(page, 500, 1200);
}

// Scan for and close the random overlays that block clicks: cookie banners, "turn on notifications",
// "save your login", one-time announcements. Conservative labels only, so it never cancels a real post.
const DISMISS = [
  /^Allow all cookies$/i, /^Accept all$/i, /^Accept$/i, /^Allow$/i, /^Allow essential and optional/i,
  /^Not now$/i, /^Not Now$/i, /^Maybe later$/i, /^Skip$/i, /^Got it$/i, /^Dismiss$/i, /^No thanks$/i, /^Turn on later$/i,
];
async function dismissPopups(page, log) {
  for (const re of DISMISS) {
    try {
      const btn = page.getByRole('button', { name: re }).first();
      if (await btn.isVisible({ timeout: 300 })) { await btn.click({ timeout: 1500 }).catch(() => {}); if (log) log(`dismissed popup: ${re.source}`); await page.waitForTimeout(rnd(400, 900)); }
    } catch { /* none */ }
  }
}

// Click that survives overlays AND heals itself: first try the fast selector (dismiss popups + force if
// needed); if the selector can't be found/clicked, fall back to VISION -- GUI-Owl looks at the screen and
// finds `find` by description, and Playwright clicks that coordinate. Selector = fast path, vision = heal.
async function clickSafe(page, locator, { log, label = 'element', find = null } = {}) {
  let appeared = true;
  try { await locator.waitFor({ state: 'visible', timeout: 10_000 }); }
  catch { appeared = false; }
  if (appeared) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try { await locator.click({ timeout: 6000 }); return; }
      catch { await dismissPopups(page, log); await locator.scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(rnd(600, 1200)); }
    }
    try { await locator.click({ force: true }); return; } catch { /* fall to vision */ }
  }
  // Heal with vision.
  if (find && await visionAvailable()) {
    if (log) log(`selector failed for ${label}; asking vision to find it`);
    if (await clickWhere(page, find, { log })) return;
  }
  throw new Error(`${label} not found (selector${find ? ' and vision' : ''})`);
}

// Connect, open a fresh tab in your existing Chrome, run `fn(page)`. We deliberately DO NOT close the tab
// afterward -- closing it can abort an upload that is still finishing. The tab is left open (the post
// completes in it) and we only disconnect Playwright. You can close leftover tabs whenever.
async function withPage(fn, { visible = true } = {}) {
  let browser;
  try { browser = await chromium.connectOverCDP(config.posterCdp, { timeout: 10_000 }); }
  catch { throw new Error('Could not reach your Chrome. Make sure the posting Chrome (the one with TextNow) is running.'); }
  try {
    const ctx = browser.contexts()[0];
    if (!ctx) throw new Error('No Chrome window is open.');
    const page = await ctx.newPage();
    if (visible) { try { await page.bringToFront(); } catch { /* fine if minimized */ } }
    return await fn(page);
  } finally {
    // Disconnect the Playwright client only. The real Chrome and the tab we opened both stay open.
    try { await browser.close(); } catch { /* connectOverCDP: disconnects, does not close Chrome/tabs */ }
  }
}

const loggedOut = (url) => /\/(login|accounts\/login|i\/flow\/login|signin|auth)/i.test(url);

// ---------------------------------------------------------------- per-platform coded steps
// Each returns { status: 'done' | 'needs-login' | 'error', detail? }.
const PLATFORMS = {
  async x(page, { text, image, video }, log) {
    await page.goto('https://x.com/home', { waitUntil: 'domcontentloaded', timeout: 30_000 });
    log('opened x.com'); await pause(page, 1500, 2600);
    if (loggedOut(page.url())) return { status: 'needs-login' };
    await dismissPopups(page, log);
    const box = page.locator('[data-testid="tweetTextarea_0"]').first();
    try { await box.waitFor({ state: 'visible', timeout: 8000 }); }
    catch { return { status: 'needs-login', detail: 'X composer not found (signed out in the posting Chrome?).' }; }
    if (text) { await typeHuman(page, box, text); log('typed caption'); }
    const media = video || image;
    if (media) {
      await page.locator('[data-testid="fileInput"]').first().setInputFiles(media);
      log('attached media'); await page.waitForTimeout(video ? rnd(9000, 15000) : rnd(3000, 5000));
    }
    await dismissPopups(page, log);
    await clickSafe(page, page.locator('[data-testid="tweetButtonInline"], [data-testid="tweetButton"]').first(), { log, label: 'X Post button', find: 'the dark "Post" button that submits the tweet, at the bottom-right of the compose box' });
    log('clicked Post'); await pause(page, 2500, 4000);
    return { status: 'done' };
  },

  async facebook(page, { text, image, video }, log) {
    await page.goto('https://www.facebook.com/', { waitUntil: 'domcontentloaded', timeout: 30_000 });
    log('opened facebook.com'); await pause(page, 1800, 3000);
    if (loggedOut(page.url())) return { status: 'needs-login' };
    await dismissPopups(page, log);
    const opener = page.getByText(/what's on your mind|whats on your mind/i).first();
    try { await opener.waitFor({ state: 'visible', timeout: 8000 }); }
    catch { return { status: 'needs-login', detail: 'Facebook composer not found (signed out?).' }; }
    await opener.click(); log('opened composer'); await pause(page, 1500, 2600);
    await dismissPopups(page, log);   // the "default audience" / merge announcement over the composer
    const media = video || image;
    // Attach media FIRST -- attaching it resets the composer and would wipe a caption typed beforehand.
    if (media) {
      const photoBtn = page.locator('div[role="dialog"] [aria-label="Photo/video"], [aria-label="Photo/video"]').first();
      try { await photoBtn.click(); await pause(page, 800, 1500); } catch { /* the file input may already exist */ }
      const input = page.locator('div[role="dialog"] input[type="file"], input[accept*="image"], input[accept*="video"]').first();
      await input.setInputFiles(media); log('attached media');
      await page.waitForTimeout(video ? rnd(18000, 26000) : rnd(5000, 8000));   // let the media finish processing
    }
    // THEN the caption, so it sticks. Selector first; vision-click the box if the text doesn't land.
    if (text) {
      const box = page.locator('div[role="dialog"] [contenteditable="true"][role="textbox"], [aria-label*="mind"][role="textbox"]').first();
      let ok = false;
      try { await box.waitFor({ state: 'visible', timeout: 8000 }); await typeHuman(page, box, text); const v = (await box.innerText().catch(() => '')) || ''; ok = v.includes(text.slice(0, 6)); } catch { /* vision */ }
      if (!ok) { if (await clickWhere(page, 'the "What\'s on your mind" text box near the top of the Create post dialog', { log })) { await page.waitForTimeout(500); await page.keyboard.type(text, { delay: 70 }); } }
      log('typed caption');
    }
    await dismissPopups(page, log);
    // The real submit is the LAST [aria-label="Post"] button (the big blue one at the bottom); .first()
    // grabs a wrong one. Click it, verify the dialog closed, and vision-heal if not.
    const postClosed = async (timeout) => { try { await page.getByText('Create post', { exact: true }).first().waitFor({ state: 'hidden', timeout }); return true; } catch { return false; } };
    const postBtns = page.locator('div[role="dialog"] [aria-label="Post"][role="button"]');
    const nBtns = await postBtns.count().catch(() => 0);
    const realPost = nBtns > 0 ? postBtns.nth(nBtns - 1) : page.getByRole('button', { name: 'Post', exact: true }).last();
    await clickSafe(page, realPost, { log, label: 'Facebook Post button', find: 'the big blue "Post" button spanning the width at the very bottom of the Create post dialog' });
    log(`clicked Post (of ${nBtns} candidates)`);
    if (await postClosed(video ? 120_000 : 30_000)) { log('Facebook posted (dialog closed)'); return { status: 'done' }; }
    log('dialog still open; vision-clicking the real Post button');
    if (await clickWhere(page, 'the big blue "Post" button spanning the width at the very bottom of the Create post dialog', { log })) {
      if (await postClosed(video ? 120_000 : 45_000)) { log('Facebook posted (after vision click)'); return { status: 'done' }; }
    }
    return { status: 'error', detail: 'Facebook Post would not submit (dialog stayed open).' };
  },

  async instagram(page, { text, image, video }, log) {
    const media = video || image;
    if (!media) return { status: 'error', detail: 'Instagram needs an image or video.' };
    await page.goto('https://www.instagram.com/', { waitUntil: 'domcontentloaded', timeout: 30_000 });
    log('opened instagram.com'); await pause(page, 2000, 3200);
    if (loggedOut(page.url())) return { status: 'needs-login' };
    await dismissPopups(page, log);   // "Save login info?", "Turn on notifications", cookie banner
    try { await clickSafe(page, page.locator('svg[aria-label="New post"]').first(), { log, label: 'Instagram New post', find: 'the New post button, a plus sign inside a square outline, in the far-left vertical navigation sidebar' }); log('clicked New post'); }
    catch { return { status: 'needs-login', detail: 'Instagram New post not found (signed out, or the layout changed).' }; }
    await pause(page, 1200, 2200);
    try { const postOpt = page.getByRole('link', { name: /^Post$/ }).first(); if (await postOpt.isVisible({ timeout: 1500 })) { await postOpt.click(); await pause(page); } } catch { /* no submenu */ }
    const input = page.locator('input[type="file"]').first();
    try { await input.waitFor({ state: 'attached', timeout: 8000 }); } catch { return { status: 'error', detail: 'Instagram file picker not found.' }; }
    await input.setInputFiles(media); log('attached media');
    await page.waitForTimeout(video ? rnd(10000, 16000) : rnd(5000, 8000));
    await dismissPopups(page, log);   // e.g. a "video will be shared as a reel" / "OK" notice
    // Next (crop) -> Next (edit) -> caption -> Share. Selector first, vision heals.
    for (let i = 0; i < 2; i++) {
      await clickSafe(page, page.getByRole('button', { name: /^Next$/ }).first(), { log, label: `Instagram Next ${i + 1}`, find: 'the blue "Next" text button in the top-right corner of the Create new post dialog' });
      log(`clicked Next ${i + 1}`); await pause(page, 1500, 2600);
    }
    if (text) {
      const cap = page.locator('[aria-label="Write a caption..."], div[contenteditable="true"][role="textbox"]').first();
      try { await cap.waitFor({ state: 'visible', timeout: 6000 }); await typeHuman(page, cap, text); log('typed caption'); } catch { /* caption optional */ }
    }
    await dismissPopups(page, log);
    await clickSafe(page, page.getByRole('button', { name: /^Share$/ }).first(), { log, label: 'Instagram Share', find: 'the blue "Share" text button in the top-right corner of the Create new post dialog' });
    log('clicked Share (uploading)');
    // CRITICAL: the share shows a "Sharing..." spinner while the video uploads. Wait for it to finish, or
    // closing the tab kills the upload. Then VERIFY with vision that it actually posted.
    try { await page.getByText(/has been shared|post shared/i).first().waitFor({ state: 'visible', timeout: 120_000 }); log('Instagram confirmed shared'); return { status: 'done' }; }
    catch { /* no text confirmation; ask vision */ }
    await page.waitForTimeout(8000);
    const ok = await confirm(page, 'On this Instagram screen, has the post finished sharing (you see "Your post has been shared" or the composer dialog is gone)?').catch(() => false);
    log(ok ? 'vision verified: posted' : 'vision could not verify the post');
    return ok ? { status: 'done' } : { status: 'error', detail: 'Shared but could not verify it posted.' };
  },

  async tiktok(page, { text, video }, log) {
    if (!video) return { status: 'error', detail: 'TikTok needs a video.' };
    await page.goto('https://www.tiktok.com/tiktokstudio/upload', { waitUntil: 'domcontentloaded', timeout: 30_000 });
    log('opened TikTok upload'); await pause(page, 2500, 4000);
    if (loggedOut(page.url()) || /login/i.test(page.url())) return { status: 'needs-login' };
    await dismissPopups(page, log);   // cookie banner, app-download nag
    const input = page.locator('input[type="file"]').first();
    try { await input.waitFor({ state: 'attached', timeout: 10_000 }); }
    catch { return { status: 'needs-login', detail: 'TikTok upload box not found (signed out?).' }; }
    await input.setInputFiles(video); log('attached video');
    await page.waitForTimeout(rnd(12000, 20000));   // TikTok processes the video
    if (text) {
      const cap = page.locator('div[contenteditable="true"], [data-contents="true"]').first();
      try { await cap.waitFor({ state: 'visible', timeout: 8000 }); await cap.click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Delete'); await typeHuman(page, cap, text); log('typed caption'); } catch { /* caption optional */ }
    }
    await dismissPopups(page, log);
    // Real post-success signals only (NOT the file-"Uploaded" text, which is always there after the upload).
    const tiktokPosted = async (timeout) => {
      try { await Promise.race([
        page.waitForURL(/tiktokstudio\/content/i, { timeout }),
        page.getByText(/your video (is being|has been) (uploaded to tiktok|posted)|view profile|manage your posts/i).first().waitFor({ state: 'visible', timeout }),
      ]); return true; } catch { return false; }
    };
    await page.locator('button:has-text("Post"), [data-e2e="post_video_button"]').first().scrollIntoViewIfNeeded().catch(() => {});
    await clickSafe(page, page.locator('[data-e2e="post_video_button"], button:has-text("Post")').first(), { log, label: 'TikTok Post button', find: 'the red "Post" button at the bottom of the TikTok upload page' });
    log('clicked Post');
    if (await tiktokPosted(60_000)) { log('TikTok posted (confirmed)'); return { status: 'done' }; }
    log('no confirmation; vision-clicking the Post button');
    if (await clickWhere(page, 'the red "Post" button at the bottom of the TikTok upload form', { log })) {
      if (await tiktokPosted(90_000)) { log('TikTok posted (after vision click)'); return { status: 'done' }; }
    }
    return { status: 'error', detail: 'TikTok Post not confirmed.' };
  },

  async youtube(page, { text, video }, log) {
    if (!video) return { status: 'error', detail: 'YouTube needs a video.' };
    await page.goto('https://studio.youtube.com/', { waitUntil: 'networkidle', timeout: 45_000 }).catch(() => {});
    await page.bringToFront().catch(() => {});   // Studio throttles rendering in a background tab
    log('opened YouTube Studio'); await pause(page, 3000, 5000);
    if (loggedOut(page.url()) || /accounts\.google\.com/.test(page.url())) return { status: 'needs-login' };
    await dismissPopups(page, log);
    // Studio is a heavy Polymer SPA that sometimes boots blank. Give it real time and reload up to twice.
    let shell = false;
    for (let tries = 0; tries < 3 && !shell; tries++) {
      try { await page.locator('#upload-button, ytcp-button[aria-label="Create"], ytcp-navigation-drawer, ytcp-header').first().waitFor({ state: 'visible', timeout: 20_000 }); shell = true; log('Studio rendered'); }
      catch { log(`Studio blank (try ${tries + 1}); reloading`); await page.reload({ waitUntil: 'networkidle', timeout: 45_000 }).catch(() => {}); await page.bringToFront().catch(() => {}); await pause(page, 5000, 8000); await dismissPopups(page, log); }
    }
    if (!shell) return { status: 'error', detail: 'YouTube Studio would not load (stayed blank).' };
    // Open the uploader. On an empty-ish channel the dashboard shows #upload-button; once the channel has
    // videos that card can be gone, so fall back to the top-right Create menu -> Upload videos.
    let opened = false;
    try {
      await page.locator('#upload-button').first().waitFor({ state: 'visible', timeout: 9000 });
      await clickSafe(page, page.locator('#upload-button').first(), { log, label: 'YouTube Upload button', find: 'the "Create" camera-plus button in the top-right of YouTube Studio, or the "Upload videos" button' });
      opened = true; log('clicked Upload (dashboard)');
    } catch { /* fall back to the Create menu */ }
    if (!opened) {
      try {
        await clickSafe(page, page.locator('ytcp-button#create-icon, ytcp-button[aria-label="Create"], #create-icon').first(), { log, label: 'YouTube Create button' });
        await pause(page, 900, 1700);
        await clickSafe(page, page.getByText(/^\s*Upload videos?\s*$/i).first(), { log, label: 'YouTube "Upload videos" item' });
        log('clicked Create > Upload videos');
      } catch { return { status: 'error', detail: 'YouTube upload entry not found (dashboard button and Create menu both missing).' }; }
    }
    await pause(page, 1500, 2600);
    const input = page.locator('input[type="file"]').first();
    try { await input.waitFor({ state: 'attached', timeout: 10_000 }); } catch { return { status: 'error', detail: 'YouTube file picker not found.' }; }
    await input.setInputFiles(video); log('attached video');
    await page.waitForTimeout(rnd(8000, 14000));   // upload starts; details dialog opens
    if (text) {
      try { const title = page.locator('#textbox').first(); await title.waitFor({ state: 'visible', timeout: 10_000 }); await title.click(); await page.keyboard.press('Control+A'); await page.keyboard.press('Delete'); await typeHuman(page, title, text.slice(0, 95)); log('set title'); } catch { /* keep default title */ }
    }
    // REQUIRED on the Details step: the "made for kids" audience. Next silently won't advance until set.
    try { await page.locator('[name="VIDEO_MADE_FOR_KIDS_NOT_MFK"]').first().click({ timeout: 8000 }); log('set not-made-for-kids'); await pause(page, 900, 1600); }
    catch { return { status: 'error', detail: 'YouTube "made for kids" option not found.' }; }
    // Step through Details -> Elements -> Checks -> Visibility. Click Next until it's gone.
    for (let i = 0; i < 4; i++) {
      const next = page.locator('#next-button').first();
      try { await next.waitFor({ state: 'visible', timeout: 7000 }); } catch { break; }
      await pause(page, 1000, 2000);
      await next.click(); log(`clicked Next (${i + 1})`);
      await pause(page, 1200, 2200);
    }
    try { await page.locator('[name="PUBLIC"], #public-radio-button, tp-yt-paper-radio-button[name="PUBLIC"]').first().click({ timeout: 6000 }); log('set Public'); await pause(page); } catch { /* leave default visibility */ }
    await clickSafe(page, page.locator('#done-button').first(), { log, label: 'YouTube Publish button', find: 'the blue "Publish" or "Done" button at the bottom-right of the upload dialog' });
    log('clicked Publish (uploading)');
    // The video may still be uploading when we hit Publish; let it finish before closing the tab.
    try { await page.locator('#done-button').first().waitFor({ state: 'detached', timeout: 45_000 }); log('publish dialog closed'); } catch { /* */ }
    await page.waitForTimeout(rnd(10000, 16000));
    return { status: 'done' };
  },
};

const LOGIN_CHECK = {
  x: async (page) => { await page.goto('https://x.com/home', { waitUntil: 'domcontentloaded', timeout: 30_000 }); await pause(page, 1500, 2500); return !loggedOut(page.url()) && await page.locator('[data-testid="tweetTextarea_0"], [data-testid="SideNav_NewTweet_Button"]').first().isVisible().catch(() => false); },
  instagram: async (page) => { await page.goto('https://www.instagram.com/', { waitUntil: 'domcontentloaded', timeout: 30_000 }); await pause(page, 1800, 2800); return !loggedOut(page.url()) && await page.locator('svg[aria-label="New post"], svg[aria-label="Home"]').first().isVisible().catch(() => false); },
  facebook: async (page) => { await page.goto('https://www.facebook.com/', { waitUntil: 'domcontentloaded', timeout: 30_000 }); await pause(page, 1800, 2800); return !loggedOut(page.url()) && await page.getByText(/what's on your mind/i).first().isVisible().catch(() => false); },
  tiktok: async (page) => { await page.goto('https://www.tiktok.com/tiktokstudio/upload', { waitUntil: 'domcontentloaded', timeout: 30_000 }); await pause(page, 2000, 3000); return !/login/i.test(page.url()) && await page.locator('input[type="file"]').first().isVisible({ timeout: 3000 }).catch(() => false); },
  youtube: async (page) => { await page.goto('https://studio.youtube.com/', { waitUntil: 'domcontentloaded', timeout: 30_000 }); await pause(page, 2000, 3000); return !/accounts\.google\.com/.test(page.url()); },
};

/** Post `content` to one `platform`. content: { text, image?, video? } (image/video = local file paths).
 *  Returns { status, detail?, steps } where steps is the timestamped play-by-play (for logging). */
export async function post(platform, content, { visible = true } = {}) {
  const fn = PLATFORMS[platform];
  if (!fn) return { status: 'error', detail: `Unknown platform: ${platform}`, steps: [] };
  const steps = [];
  const runDir = join(SHOTS_DIR, `${platform}-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`);
  let pageRef = null, n = 0;
  // Each action records a step AND fires off a screenshot so we have a visual trail to debug from.
  const log = (m) => {
    const at = new Date().toISOString().slice(11, 19);
    let shot = null;
    if (pageRef) {
      shot = join(runDir, `${String(++n).padStart(2, '0')}-${slug(m)}.png`);
      try { mkdirSync(runDir, { recursive: true }); pageRef.screenshot({ path: shot, timeout: 5000 }).catch(() => {}); } catch { shot = null; }
    }
    steps.push({ at, msg: m, shot });
  };
  try {
    const r = await withPage(async (page) => { pageRef = page; return fn(page, content || {}, log); }, { visible });
    try { log(`final: ${r.status}`); } catch { /* */ }
    return { ...r, steps, shotDir: runDir };
  } catch (e) { try { log(`threw: ${e.message}`); } catch { /* */ } return { status: 'error', detail: e.message, steps, shotDir: runDir }; }
}

/** Is this platform signed in on your Chrome right now? true/false (or throws if Chrome unreachable). */
export async function isSignedIn(platform) {
  const check = LOGIN_CHECK[platform];
  if (!check) return null;
  return withPage((page) => check(page), { visible: false });
}

export const posterReady = async () => {
  try { const b = await chromium.connectOverCDP(config.posterCdp, { timeout: 5000 }); await b.close(); return true; }
  catch { return false; }
};
