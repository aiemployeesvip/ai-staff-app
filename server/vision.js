// Vision for the poster: GUI-Owl (the local screen-reading model on :8081) looks at a Playwright
// screenshot and says WHERE something is, or WHETHER something is true. Playwright then clicks the
// coordinate itself (over CDP, so it still works minimized and never touches your real mouse).
//
// This is the "eyes" half of the self-healing engine:
//   - locate(page, "the New post button")  -> { x, y } in page pixels (or null)
//   - clickWhere(page, "the Share button")  -> finds it and clicks it
//   - confirm(page, "has the post been shared?") -> true / false
import { config } from './config.js';

const OWL_URL = config.owlVisionUrl || 'http://127.0.0.1:8081/v1/chat/completions';

async function owlAsk(pngBase64, text, maxTokens = 40) {
  const r = await fetch(OWL_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(120_000),
    body: JSON.stringify({
      messages: [{ role: 'user', content: [
        { type: 'image_url', image_url: { url: `data:image/png;base64,${pngBase64}` } },
        { type: 'text', text },
      ] }],
      temperature: 0,
      max_tokens: maxTokens,
    }),
  });
  if (!r.ok) throw new Error(`GUI-Owl returned ${r.status}`);
  const data = await r.json();
  return String(data.choices?.[0]?.message?.content || '').trim();
}

export async function visionAvailable() {
  try { const r = await fetch(OWL_URL.replace(/\/chat\/completions$/, '/models'), { signal: AbortSignal.timeout(3000) }); return r.ok; }
  catch { return false; }
}

/** Where is `description` on the page? Returns { x, y } in page pixels, plus the raw reply, or null. */
export async function locate(page, description) {
  const buf = await page.screenshot({ type: 'png' });
  const vp = page.viewportSize() || await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const reply = await owlAsk(buf.toString('base64'), `Find this on the screen: ${description}. Reply with only the click point as (x, y).`);
  const nums = reply.match(/\d+\.?\d*/g);
  if (!nums || nums.length < 2) return { point: null, reply };
  const nx = parseFloat(nums[0]), ny = parseFloat(nums[1]);
  if (!(nx >= 0 && nx <= 1000 && ny >= 0 && ny <= 1000)) return { point: null, reply };
  return { point: { x: Math.round((nx / 1000) * vp.width), y: Math.round((ny / 1000) * vp.height) }, reply };
}

/** Find `description` with vision and click it (via CDP mouse, so it works minimized). */
export async function clickWhere(page, description, { log } = {}) {
  const { point, reply } = await locate(page, description);
  if (!point) { if (log) log(`vision could not find: ${description} (${reply})`); return false; }
  if (log) log(`vision found "${description}" at ${point.x},${point.y}`);
  await page.mouse.move(point.x, point.y, { steps: 6 });
  await page.waitForTimeout(150 + Math.floor(Math.random() * 350));
  await page.mouse.click(point.x, point.y);
  return true;
}

/** Yes/no question about the current screen (popups, success confirmation, etc.). */
export async function confirm(page, question) {
  const buf = await page.screenshot({ type: 'png' });
  const reply = await owlAsk(buf.toString('base64'), `${question} Answer only "yes" or "no".`, 8);
  return /^\s*yes/i.test(reply);
}
