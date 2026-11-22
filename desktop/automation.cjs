// Human-paced automation inside a real, already-signed-in site tab.
// It drives the existing WebContentsView (the same session you signed into) with TRUSTED
// input events — real mouse moves/clicks and keystrokes — at a human pace. It never tries to
// beat a login or CAPTCHA: it detects those and stops so a person can step in.
//
// This replaces the GUI-Owl (screen + pixel) approach. No Python, no vision model, no second
// browser — just the logged-in Chromium tab you already have.

const rand = (min, max) => min + Math.random() * (max - min);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs IN the page. Looks for anything that needs a human (so we can stop and ask, not fake it).
const CHALLENGE_PROBE = `(() => {
  const has = (sel) => !!document.querySelector(sel);
  const text = (document.body ? document.body.innerText : '').slice(0, 8000);
  if (has('iframe[src*="recaptcha"],iframe[src*="hcaptcha"],iframe[title*="captcha" i],div.g-recaptcha,div.h-captcha,#captcha,[data-captcha]')
      || /are you (a )?human|verify you.?re human|complete the captcha|unusual traffic|press and hold/i.test(text))
    return 'captcha';
  if (has('input[autocomplete="one-time-code"],input[name*="otp" i],input[name*="code" i][inputmode="numeric"]')
      || /verification code|enter the code|two-factor|2-step|enter the 6-digit/i.test(text))
    return 'code';
  if (has('input[type="password"]') || /session (has )?expired|please log ?in again|you.?ve been logged out/i.test(text))
    return 'login';
  return null;
})()`;

async function detectChallenge(wc) {
  try { return (await wc.executeJavaScript(CHALLENGE_PROBE, true)) || null; }
  catch { return null; }
}

// Center of an element in viewport (== view) coordinates, or null if it isn't there / visible.
async function rectOf(wc, selector) {
  return wc.executeJavaScript(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    el.scrollIntoView({ block: 'center', inline: 'center' });
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`, true);
}

// Trusted input via CDP (Input domain). These dispatch real browser input (isTrusted = true) and work
// even when the tab isn't the foreground window — without setting navigator.webdriver or automation flags.
function ensureDebugger(wc) { if (!wc.debugger.isAttached()) wc.debugger.attach('1.3'); }
const cdp = (wc, method, params) => wc.debugger.sendCommand(method, params);

// A trusted click: move the pointer there, then press and release (unlike el.click(), isTrusted = true).
async function humanClick(wc, selector) {
  const p = await rectOf(wc, selector);
  if (!p) return false;
  const x = Math.round(p.x), y = Math.round(p.y);
  await cdp(wc, 'Input.dispatchMouseEvent', { type: 'mouseMoved', x: x - Math.round(rand(6, 30)), y: y - Math.round(rand(6, 30)) });
  await sleep(rand(40, 140));
  await cdp(wc, 'Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await sleep(rand(60, 200));
  await cdp(wc, 'Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await sleep(rand(30, 110));
  await cdp(wc, 'Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  return true;
}

// Trusted typing: focus the field, then insert characters one at a time at a human cadence.
async function humanType(wc, selector, text) {
  if (!(await humanClick(wc, selector))) return false;
  await wc.executeJavaScript(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (el) { el.focus(); if ('value' in el) el.value = ''; } })()`, true);
  await sleep(rand(80, 200));
  for (const ch of String(text)) {
    await cdp(wc, 'Input.insertText', { text: ch });
    await sleep(rand(55, 170));   // human keystroke cadence
  }
  return true;
}

async function waitFor(wc, selector, timeoutMs = 15000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (await wc.executeJavaScript(`!!document.querySelector(${JSON.stringify(selector)})`, true)) return true;
    await sleep(300);
  }
  return false;
}

/**
 * Run approved steps in a site tab, at a human pace, stopping for anything that needs a person.
 * steps: [{ action, selector?, text?, url?, timeout? }]  actions: goto | type | click | waitFor | read
 * Returns { status: 'done' | 'needs-you' | 'error', stoppedBy?, reads?, error? }.
 */
async function runSteps(view, steps, { onStep } = {}) {
  const wc = view.webContents;
  const reads = {};
  try { ensureDebugger(wc); } catch { /* another debugger is attached; input steps will report an error below */ }
  try {
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    // Before touching the page, make sure it isn't asking for a human.
    const challenge = await detectChallenge(wc);
    if (challenge) return { status: 'needs-you', stoppedBy: challenge, atStep: i };

    try {
      if (step.action === 'goto') {
        await wc.loadURL(step.url);
        await new Promise((r) => { wc.once('did-stop-loading', r); setTimeout(r, step.timeout || 20000); });
      } else if (step.action === 'type') {
        if (!(await humanType(wc, step.selector, step.text))) return { status: 'error', error: `Couldn't find ${step.selector}`, atStep: i };
      } else if (step.action === 'click') {
        if (!(await humanClick(wc, step.selector))) return { status: 'error', error: `Couldn't find ${step.selector}`, atStep: i };
        await new Promise((r) => { wc.once('did-stop-loading', r); setTimeout(r, 1500); });   // a click may navigate
      } else if (step.action === 'waitFor') {
        if (!(await waitFor(wc, step.selector, step.timeout))) {
          // Timed out — often because a challenge appeared. Check and report that instead of a bare timeout.
          const c = await detectChallenge(wc);
          return c ? { status: 'needs-you', stoppedBy: c, atStep: i } : { status: 'error', error: `Timed out waiting for ${step.selector}`, atStep: i };
        }
      } else if (step.action === 'read') {
        reads[step.selector] = await wc.executeJavaScript(`(() => { const el = document.querySelector(${JSON.stringify(step.selector)}); return el ? el.innerText : null; })()`, true);
      }
    } catch (e) {
      return { status: 'error', error: e.message, atStep: i };
    }

    onStep?.(i, step);
    await sleep(rand(400, 1400));   // human pause between actions
  }
  // One last look: did a challenge pop up right at the end (e.g. after submit)?
  const endChallenge = await detectChallenge(wc);
  if (endChallenge) return { status: 'needs-you', stoppedBy: endChallenge };
  return { status: 'done', reads };
  } finally {
    try { if (wc.debugger.isAttached()) wc.debugger.detach(); } catch { /* already gone */ }
  }
}

module.exports = { runSteps, detectChallenge };
