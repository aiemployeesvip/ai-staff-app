// Broadcast: one post -> all your socials at once. Each platform is posted by the poster, which drives
// YOUR real, signed-in Chrome over CDP -- DOM only, so it never touches your mouse and works minimized.
// Posts are spaced out with human-like gaps so it doesn't look like a bot firing everything at once.
//
// Content reality (not every network takes every post):
//   - text only       -> X, Facebook, LinkedIn
//   - with an image   -> + Instagram
//   - with a video    -> + TikTok, YouTube
// A platform that needs media it wasn't given is skipped, and we say which.
import { postWithRecipe, hasRecipe } from './agent/replay.js';   // replays the posts you recorded by hand (no model)
import { screenTiles } from './agent/browser.js';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { audit, db } from './db.js';
import { config, DATA_DIR } from './config.js';
import { queueText } from './outbox.js';

const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mediaWord = (content) => (content.video ? 'video' : content.image ? 'picture' : 'post');

const PLATFORMS = {
  x:         { name: 'X',         url: 'x.com',         needs: 'text'  },
  facebook:  { name: 'Facebook',  url: 'facebook.com',  needs: 'text'  },
  linkedin:  { name: 'LinkedIn',  url: 'linkedin.com',  needs: 'text'  },
  instagram: { name: 'Instagram', url: 'instagram.com', needs: 'image' },
  tiktok:    { name: 'TikTok',    url: 'tiktok.com',    needs: 'video' },
  youtube:   { name: 'YouTube',   url: 'youtube.com',   needs: 'video' },
  youtubeshorts: { name: 'YouTube Shorts', url: 'youtube.com', needs: 'video' },
};
// Live split-screen: minimize these sites' windows this long after they start (they keep posting
// minimized). YouTube is the slow one -- it keeps uploading after the others are done.
const LIVE_MINIMIZE_AFTER = { youtube: 40_000 };
// Platforms that post through another platform's recorded recipe (a Short is just a vertical YouTube upload).
const RECIPE_SITE = { youtubeshorts: 'youtube' };
// Facebook takes a video as a Reel (Reels -> Create reel), recorded separately as "facebookreel".
// With a video and that recording, Facebook posts the Reel; otherwise it posts the words only.
const fbReel = (id, content) => id === 'facebook' && !!content.video && hasRecipe('facebookreel');
const ALL = Object.keys(PLATFORMS);
// LinkedIn is left out of "all" (flagged account that wants ID); it has no recording either.
const NEVER_DEFAULT = ['linkedin'];
// Facebook gets only the words in quotes, never the file (owner's call).
const TEXT_ONLY = ['facebook'];
// Fingerprint of a file, so the same video can't be posted twice.
export function fileHash(path) { try { return createHash('sha1').update(readFileSync(path)).digest('hex'); } catch { return null; } }
// "all socials" leaves out any platform in BROADCAST_SKIP (e.g. a flagged account you don't want
// automated -- automating a flagged account is what gets it suspended). Explicitly naming a platform
// still allows it.
const defaultPlatforms = () => ALL.filter((id) => !NEVER_DEFAULT.includes(id) && !config.broadcastSkip.includes(id));

// True if `content` has what this platform minimally needs to post.
function hasWhatItNeeds(p, content) {
  if (fbReel(p.id, content)) return true;                // a video goes up as a Facebook Reel
  if (TEXT_ONLY.includes(p.id)) return !!String(content.text || '').trim();
  if (p.needs === 'text') return true;                 // text networks also accept media, but don't require it
  if (p.needs === 'image') return !!(content.image || content.video);
  if (p.needs === 'video') return !!content.video;
  return false;
}

/**
 * Fan `content` out to `platforms` (default: all of Zoe's socials that fit the content). Each one is
 * posted by the poster (Playwright on your real Chrome), one at a time with a human gap between them.
 * content: { text, image?, video? }  (image/video are local file paths)
 * opts: { assignedTo } tags each post with the employee it was delegated to (e.g. Zoe).
 *       { visible } true shows the tab as it posts; false runs it minimized.
 * Returns { queued: [{ platform }]  (actually posted), skipped: [{ platform, why }] }.
 */
// live: post to every site AT THE SAME TIME, each in its own window tiled across the screen
// (2x2 for four sites) so you can watch them all go. No human gaps between sites in this mode.
// dryRun: rehearse -- every step except the final Post click on each site; nothing is published or logged.
export async function broadcast({ businessId, by, content, platforms, assignedTo = null, visible = true, notify = null, live = false, dryRun = false }) {
  const text = String(content?.text || '').trim();
  if (!text && !content?.image && !content?.video) throw new Error('Nothing to post -- add some text or a file.');
  const wanted = (Array.isArray(platforms) && platforms.length ? platforms : defaultPlatforms()).filter((id) => PLATFORMS[id]);

  const toRun = [], skipped = [];
  for (const id of wanted) {
    const p = PLATFORMS[id];
    if (hasWhatItNeeds({ ...p, id }, content)) toRun.push(id);
    else skipped.push({ platform: id, why: `${p.name} needs ${p.needs === 'video' ? 'a video' : 'an image or video'}.` });
  }

  const posted = [], failed = [];
  const tiles = live && toRun.length ? await screenTiles(toRun.length) : [];
  const runOne = async (id, i) => {
    const p = PLATFORMS[id];
    const task = { businessId, createdAt: new Date(), createdBy: by, memberId: assignedTo,
      kind: 'Post', site: id, title: `Post to ${p.name}`, content: text, broadcast: true,
      status: 'running', steps: [[clock(), `${by || 'Zoe'} is posting to ${p.name}...`]] };
    const { insertedId } = dryRun ? { insertedId: null } : await db.agentTasks.insertOne(task);
    if (!live && i > 0) await sleep(9000 + Math.floor(Math.random() * 15000));   // space posts out like a human

    const startedAt = new Date();
    let r;
    const reel = fbReel(id, content);
    const media = reel ? content.video : TEXT_ONLY.includes(id) ? null : (content.video || content.image || null);
    const where = { ...(live ? { hidden: false, bounds: tiles[i], minimizeAfterMs: LIVE_MINIMIZE_AFTER[id] || 0, noOwl: true, trace: true } : { hidden: !visible }), dryRun };
    try { r = await postWithRecipe(reel ? 'facebookreel' : RECIPE_SITE[id] || id, { caption: text, media, youtube: content.youtube || null }, where); }
    catch (e) { r = { status: 'error', detail: e.message, steps: [] }; }

    const status = r.status === 'done' ? 'done' : r.status === 'needs-login' ? 'needs-you' : 'failed';
    if (!dryRun) await db.agentTasks.updateOne({ _id: insertedId }, { $set: {
      status, finishedAt: new Date(),
      needsYou: r.status === 'needs-login' ? `Sign in to ${p.name} in the posting Chrome, then post again.` : null,
      error: r.status === 'error' ? (r.detail || 'Could not post.') : null,
    }, $push: { steps: [clock(), r.status === 'done' ? 'Posted' : (r.detail || r.status)] } });

    // Log every attempt -- success and failure -- so we can see what works and repeat it.
    if (!dryRun) await db.postLog.insertOne({
      businessId, platform: id, status: r.status, detail: r.detail || null,
      caption: text || null, media: reel ? 'video' : TEXT_ONLY.includes(id) ? 'none' : content.video ? 'video' : content.image ? 'image' : 'none',
      mediaHash: content.mediaHash || null,
      steps: r.steps || [], runDir: r.runDir || null, live, at: startedAt, ms: Date.now() - startedAt.getTime(), by,
    }).catch(() => {});

    if (r.status === 'done') posted.push(p.name);
    else failed.push(`${p.name}${r.detail ? ' (' + String(r.detail).slice(0, 60) + ')' : ''}`);
  };
  if (live) await Promise.all(toRun.map((id, i) => runOne(id, i)));          // all at once, side by side
  else for (let i = 0; i < toRun.length; i++) await runOne(toRun[i], i);    // one at a time, human gaps
  for (const s of skipped) failed.push(`${PLATFORMS[s.platform].name} (${s.why})`);

  if (dryRun) return { queued: [], skipped, posted: [], ready: posted, failed, dryRun: true };
  await audit(businessId, by, 'Broadcast posted', { posted, failed });
  if (notify) {
    const bits = [];
    const snippet = text ? ` "${text.length > 40 ? text.slice(0, 40).trimEnd() + '…' : text}"` : '';
    if (posted.length) bits.push(`Done -- posted your ${mediaWord(content)}${snippet} to ${posted.join(', ')}.`);
    if (failed.length) bits.push(`Couldn't do: ${failed.join('; ')}.`);
    await queueText(notify, `Complete. ${bits.join(' ') || 'Nothing went out.'}`);
  }
  return { queued: posted.map((name) => ({ platform: name })), skipped, posted, failed };
}

/**
 * Store a post to go out later. `runAt` is a Date. The scheduler fans it out (auto-approved,
 * since the owner already authorized it) when the time comes.
 * Returns the scheduled-post id and the platforms it will try.
 */
export async function scheduleBroadcast({ businessId, by, content, platforms, runAt, assignedTo = null, notify = null }) {
  const text = String(content?.text || '').trim();
  if (!text && !content?.image && !content?.video) throw new Error('Nothing to post -- add some text or a file.');
  if (!(runAt instanceof Date) || isNaN(runAt)) throw new Error('When should it go out?');
  const willTry = (Array.isArray(platforms) && platforms.length ? platforms : defaultPlatforms())
    .filter((id) => PLATFORMS[id] && hasWhatItNeeds({ ...PLATFORMS[id], id }, content));
  const doc = { businessId, by, content, platforms: willTry, assignedTo, notify, runAt, status: 'scheduled', createdAt: new Date() };
  const { insertedId } = await db.scheduledPosts.insertOne(doc);
  await audit(businessId, by, 'Post scheduled', { runAt, platforms: willTry, assignedTo });
  return { id: String(insertedId), platforms: willTry, runAt };
}

// Poll for due scheduled posts and fan them out. Safe to call repeatedly.
let schedulerTimer = null;
export async function runDuePosts() {
  const now = new Date();
  const due = await db.scheduledPosts.find({ status: 'scheduled', runAt: { $lte: now } }).limit(20).toArray();
  for (const post of due) {
    // Claim it first so two ticks can't double-post.
    const claim = await db.scheduledPosts.updateOne({ _id: post._id, status: 'scheduled' }, { $set: { status: 'sending', startedAt: new Date() } });
    if (!claim.modifiedCount) continue;
    try {
      const names = post.platforms.map((id) => PLATFORMS[id]?.name || id).join(', ');
      if (post.notify) await queueText(post.notify, `On it -- ${post.by || 'Zoe'} is posting your ${mediaWord(post.content)} to ${names} now.`);
      const r = await broadcast({ businessId: post.businessId, by: post.by, content: post.content, platforms: post.platforms, assignedTo: post.assignedTo, visible: false, notify: post.notify });
      await db.scheduledPosts.updateOne({ _id: post._id }, { $set: { status: 'done', finishedAt: new Date(), result: r } });
    } catch (e) {
      await db.scheduledPosts.updateOne({ _id: post._id }, { $set: { status: 'failed', error: e.message } });
    }
  }
}
export function startScheduler(everyMs = 30_000) {
  if (schedulerTimer) return;
  schedulerTimer = setInterval(() => runDuePosts().catch(() => {}), everyMs);
  if (schedulerTimer.unref) schedulerTimer.unref();
}

// Which platforms a post would actually be attempted on (fit the content, minus skipped ones).
export function broadcastTargets(content, platforms) {
  return (Array.isArray(platforms) && platforms.length ? platforms : defaultPlatforms())
    .filter((id) => PLATFORMS[id] && hasWhatItNeeds({ ...PLATFORMS[id], id }, content));
}

export const broadcastPlatforms = () => ALL.map((id) => ({ id, ...PLATFORMS[id] }));
