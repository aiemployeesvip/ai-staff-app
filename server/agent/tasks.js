// Task definitions. Each step has:
//   do    -- plain Playwright code using selectors that already worked (no model)
//   check -- code that verifies the step really happened
// If a step's code doesn't pass its check, the runner falls back to Hindsight, then Bonsai (with the
// checklist), then GUI-Owl. Facebook has no `do` steps: its saved Hindsight replay is the code path.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seen = (page, re) => page.getByText(re).first().isVisible().catch(() => false);
async function until(fn, ms, every = 700) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await fn()) return true; await sleep(every); }
  return false;
}
// Wait for the platform's own success signal. Keep waiting while it says it's still working; stop early
// only if the page wants another click, or after 40s with no "working" sign.
async function waitSuccess(page, { success, working = async () => false, needsAction = async () => false, ms = 180_000 }) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (await success()) return true;
    if (await needsAction()) return false;
    if (!(await working()) && Date.now() - start > 40_000) return false;
    await sleep(1500);
  }
  return false;
}
async function typeInto(page, loc, text, { clear = false } = {}) {
  await loc.click({ timeout: 10_000 });
  if (clear) { await page.keyboard.press('Control+A'); await page.keyboard.press('Delete'); }
  await page.keyboard.type(text, { delay: 15 });
}

// ---------------------------------------------------------------- X
export function xPost({ caption, media }) {
  let sent = false;
  const box = (page) => page.locator('[data-testid="tweetTextarea_0"]').first();
  const hasMedia = async (page) => (await page.locator('[data-testid="attachments"] img, [data-testid="attachments"] video').count().catch(() => 0)) > 0;
  return {
    name: 'x-post',
    context: 'Posting to this person\'s own X account from the Home compose box',
    start: 'https://x.com/home',
    vars: { caption, media },
    steps: [
      ...(media ? [{
        goal: 'Add the photo with the "Add photos or video" icon under the compose box',
        upload: '$MEDIA',
        do: async (page, v) => { await page.locator('[data-testid="fileInput"]').first().setInputFiles(v.media); return { detail: 'set the photo on X\'s file input' }; },
        check: async (page) => until(() => hasMedia(page), 15_000),
      }] : []),
      ...(caption ? [{
        goal: `Type "${caption}" into the "What's happening?" compose box`,
        do: async (page, v) => { await typeInto(page, box(page), v.caption); return { detail: 'typed the caption' }; },
        check: async (page) => ((await box(page).innerText().catch(() => '')) || '').includes(caption),
      }] : []),
      {
        goal: 'Click the "Post" button right under the compose box (NOT the "Post" link in the left menu)',
        do: async (page) => { await page.locator('[data-testid="tweetButtonInline"]').first().click({ timeout: 30_000 }); return { detail: 'clicked the compose box Post button' }; },
        check: async (page) => {
          sent = sent || await waitSuccess(page, {
            success: async () => (await seen(page, /your post was sent/i))
              || (!((await box(page).innerText().catch(() => 'x')) || '').trim() && !(await hasMedia(page))),
            working: async () => (await page.locator('[role="progressbar"]').count().catch(() => 0)) > 0,
            ms: 120_000,
          });
          return sent;
        },
        maxActions: 2,
      },
    ],
    done: async () => sent,
  };
}

// ---------------------------------------------------------------- Instagram
export function instagramPost({ caption, media }) {
  let shared = false;
  const capBox = (page) => page.locator('[aria-label="Write a caption..."]').first();
  const nextBtn = (page) => page.getByRole('button', { name: /^Next$/ }).first();
  return {
    name: 'instagram-post',
    context: 'Posting a photo with a caption to this person\'s own Instagram account',
    start: 'https://www.instagram.com/',
    vars: { caption, media },
    steps: [
      {
        goal: 'Click "Create" (the plus icon in the left menu), then "Post" if a small menu appears',
        do: async (page) => {
          await page.locator('svg[aria-label="New post"]').first().click({ force: true, timeout: 10_000 });
          const postOpt = page.getByRole('link', { name: /^Post$/ }).first();
          if (await until(() => postOpt.isVisible().catch(() => false), 2500)) await postOpt.click();
          return { detail: 'opened Create' };
        },
        check: async (page) => until(async () => (await seen(page, /select from computer/i)) || (await seen(page, /drag photos and videos here/i)), 8000),
      },
      {
        goal: 'Add the photo with the blue "Select from computer" button',
        upload: '$MEDIA',
        do: async (page, v) => { await page.locator('input[type="file"]').first().setInputFiles(v.media); return { detail: 'set the photo on Instagram\'s file input' }; },
        check: async (page) => until(async () => !(await seen(page, /select from computer/i)) && await nextBtn(page).isVisible().catch(() => false), 20_000),
      },
      {
        goal: 'Click "Next" (top-right of the dialog) until the "Write a caption..." box appears',
        do: async (page) => {
          for (let i = 0; i < 3 && !(await capBox(page).isVisible().catch(() => false)); i++) { await nextBtn(page).click({ timeout: 10_000 }); await sleep(1500); }
          return { detail: 'clicked Next to the caption screen' };
        },
        check: async (page) => until(() => capBox(page).isVisible().catch(() => false), 5000),
      },
      ...(caption ? [{
        goal: `Type "${caption}" into the "Write a caption..." box`,
        do: async (page, v) => { await typeInto(page, capBox(page), v.caption); return { detail: 'typed the caption' }; },
        check: async (page) => ((await capBox(page).innerText().catch(() => '')) || '').includes(caption),
      }] : []),
      {
        goal: 'Click "Share" (top-right of the dialog)',
        do: async (page) => { await page.getByRole('button', { name: /^Share$/ }).first().click({ timeout: 10_000 }); return { detail: 'clicked Share' }; },
        check: async (page) => {
          shared = shared || await waitSuccess(page, { success: () => seen(page, /has been shared/i), working: () => seen(page, /^Sharing/i) });
          return shared;
        },
        maxActions: 2,
      },
    ],
    done: async () => shared,
  };
}

// ---------------------------------------------------------------- TikTok
export function tiktokPost({ caption, video }) {
  let posted = false;
  const desc = (page) => page.locator('.public-DraftEditor-content, [contenteditable="true"]').first();
  const postNow = (page) => page.getByRole('button', { name: /^post now$/i }).first();
  return {
    name: 'tiktok-post',
    context: 'Posting a video with a caption to this person\'s own TikTok account in TikTok Studio',
    start: 'https://www.tiktok.com/tiktokstudio/upload',
    vars: { caption, media: video },
    steps: [
      {
        goal: 'Add the video with the "Select video" button',
        upload: '$MEDIA',
        do: async (page, v) => { await page.locator('input[type="file"]').first().setInputFiles(v.media); return { detail: 'set the video on TikTok\'s file input' }; },
        check: async (page) => until(async () => (await seen(page, /^Uploaded/i)) && await desc(page).isVisible().catch(() => false), 120_000, 1500),
      },
      ...(caption ? [{
        goal: `Replace the text in the "Description" box with "${caption}"`,
        do: async (page, v) => { await typeInto(page, desc(page), v.caption, { clear: true }); return { detail: 'typed the caption' }; },
        check: async (page) => ((await desc(page).innerText().catch(() => '')) || '').includes(caption),
      }] : []),
      {
        goal: 'Click the red "Post" button at the bottom (and "Post now" if it asks)',
        do: async (page) => {
          const btn = page.locator('[data-e2e="post_video_button"]').first();
          const target = (await btn.count()) ? btn : page.getByRole('button', { name: /^Post$/ }).last();
          await target.scrollIntoViewIfNeeded().catch(() => {});
          await target.click({ timeout: 15_000 });
          if (await until(() => postNow(page).isVisible().catch(() => false), 4000)) await postNow(page).click();
          return { detail: 'clicked Post' };
        },
        check: async (page) => {
          posted = posted || await waitSuccess(page, {
            success: async () => /tiktokstudio\/content/i.test(page.url())
              || (await seen(page, /your video (has been|is being) (uploaded|posted)|manage (your )?posts/i)),
            needsAction: async () => postNow(page).isVisible().catch(() => false),
          });
          return posted;
        },
        maxActions: 3,
      },
    ],
    done: async () => posted,
  };
}

// ---------------------------------------------------------------- YouTube
export function youtubePost({ caption, video }) {
  let published = false;
  const radio = (page, name) => page.locator(`tp-yt-paper-radio-button[name="${name}"]`).first();
  const checked = async (page, name) => /true/.test((await radio(page, name).getAttribute('aria-checked').catch(() => '')) || '');
  const title = (page) => page.locator('#title-textarea #textbox, ytcp-social-suggestions-textbox #textbox').first();
  return {
    name: 'youtube-post',
    context: 'Uploading a video to this person\'s own YouTube channel in YouTube Studio',
    start: 'https://studio.youtube.com/',
    vars: { caption, media: video },
    steps: [
      {
        goal: 'Open the uploader: "Upload videos" on the dashboard, or "Create" (top right) then "Upload videos"',
        do: async (page) => {
          const dash = page.locator('#upload-button').first();
          if (await until(() => dash.isVisible().catch(() => false), 10_000)) { await dash.click(); return { detail: 'clicked the dashboard Upload button' }; }
          await page.locator('ytcp-button#create-icon, #create-icon').first().click({ timeout: 10_000 });
          await page.getByText(/^\s*Upload videos?\s*$/i).first().click({ timeout: 8000 });
          return { detail: 'Create > Upload videos' };
        },
        check: async (page) => until(async () => (await seen(page, /select files/i)) || (await seen(page, /drag and drop video files/i)), 10_000),
      },
      {
        goal: 'Add the video with "Select files"',
        upload: '$MEDIA',
        do: async (page, v) => { await page.locator('input[type="file"]').first().setInputFiles(v.media); return { detail: 'set the video on YouTube\'s file input' }; },
        check: async (page) => until(() => title(page).isVisible().catch(() => false), 60_000, 1500),
      },
      ...(caption ? [{
        goal: `Replace the text in the "Title" box with "${caption}"`,
        do: async (page, v) => { await typeInto(page, title(page), v.caption, { clear: true }); return { detail: 'typed the title' }; },
        check: async (page) => ((await title(page).innerText().catch(() => '')) || '').includes(caption),
      }] : []),
      {
        goal: 'Under "Audience", choose "No, it\'s not made for kids"',
        do: async (page) => { await radio(page, 'VIDEO_MADE_FOR_KIDS_NOT_MFK').click({ timeout: 10_000 }); return { detail: 'set not made for kids' }; },
        check: async (page) => until(() => checked(page, 'VIDEO_MADE_FOR_KIDS_NOT_MFK'), 3000),
      },
      {
        goal: 'Click "Next" (bottom right) until the "Visibility" page with "Public" appears',
        do: async (page) => {
          for (let i = 0; i < 4 && !(await radio(page, 'PUBLIC').isVisible().catch(() => false)); i++) { await page.locator('#next-button').first().click({ timeout: 10_000 }); await sleep(1500); }
          return { detail: 'clicked Next to Visibility' };
        },
        check: async (page) => until(() => radio(page, 'PUBLIC').isVisible().catch(() => false), 5000),
      },
      {
        goal: 'Choose "Public"',
        do: async (page) => { await radio(page, 'PUBLIC').click({ timeout: 10_000 }); return { detail: 'chose Public' }; },
        check: async (page) => until(() => checked(page, 'PUBLIC'), 3000),
      },
      {
        goal: 'Click "Publish" (bottom right)',
        do: async (page) => { await page.locator('#done-button').first().click({ timeout: 15_000 }); return { detail: 'clicked Publish' }; },
        check: async (page) => {
          published = published || await waitSuccess(page, {
            success: () => seen(page, /video published|processing will begin|we.ll email you when your video is ready/i),
            working: () => seen(page, /uploading|checking|saving/i),
          });
          return published;
        },
        maxActions: 2,
      },
    ],
    done: async () => published,
  };
}

// ---------------------------------------------------------------- Facebook (replays its saved Hindsight steps)
async function fbComposer(page) {
  return page.evaluate(() => {
    const d = [...document.querySelectorAll('[role=dialog]')].find((x) => /create post/i.test((x.innerText || '').slice(0, 300)) && x.getBoundingClientRect().height > 80);
    if (!d) return null;
    const tb = d.querySelector('[contenteditable=true][role=textbox]');
    const bigMedia = [...d.querySelectorAll('img, video')].some((m) => m.getBoundingClientRect().height > 120);
    return { text: tb ? tb.innerText.trim() : '', hasMedia: bigMedia };
  }).catch(() => null);
}
async function fbPosting(page) {
  return page.evaluate(() => [...document.querySelectorAll('[role=dialog]')]
    .some((d) => /create post/i.test((d.innerText || '').slice(0, 300)) && /\bPosting\b/.test(d.innerText || ''))).catch(() => false);
}
const fbError = (snap) => (snap?.notes || []).some((n) => /couldn.t|could not|went wrong|try again|error/i.test(n));

export function facebookPost({ caption, media }) {
  let published = false;
  return {
    name: 'facebook-post',
    context: 'Posting a photo with a caption to this person\'s own Facebook feed',
    start: 'https://www.facebook.com/',
    vars: { caption, media },
    steps: [
      { goal: 'Open the "What\'s on your mind" box at the top of the feed', check: async (page) => until(async () => !!(await fbComposer(page)), 5000), maxActions: 4 },
      ...(media ? [{ goal: 'Add the photo with the green "Photo/video" button in the Create post dialog', upload: '$MEDIA', check: async (page) => until(async () => (await fbComposer(page))?.hasMedia, 10_000), maxActions: 4 }] : []),
      ...(caption ? [{ goal: `Type "${caption}" into the post's text box in the Create post dialog`, check: async (page) => ((await fbComposer(page))?.text || '').includes(caption), maxActions: 4 }] : []),
      {
        goal: 'Click the blue "Post" button at the bottom of the Create post dialog',
        check: async (page) => {
          published = published || await waitSuccess(page, { success: async () => !(await fbComposer(page)), working: () => fbPosting(page) });
          return published;
        },
        maxActions: 3,
      },
    ],
    done: async (page, snap) => published && !fbError(snap),
  };
}
