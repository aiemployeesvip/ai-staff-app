// KEEP-ALIVE for the chat-app sign-ins in the posting Chrome (the one Playwright attaches to over CDP).
// WhatsApp, Telegram and the other standalone chat apps log out if their tab sits idle for a long time.
// Every few hours this reloads those tabs so the session stays fresh, and notes any that dropped.
//
// Only the STANDALONE chat apps are touched -- never the social tabs (X/Facebook/Instagram/TikTok/YouTube
// or the DM inboxes that share those logins), so this can never collide with a post going out.
import { connect } from './browser.js';

// id -> { match (how to spot the tab), loggedOut (text/selector that means "signed out") }
export const CHAT_APPS = {
  whatsapp: { host: 'web.whatsapp.com',  name: 'WhatsApp',   out: /log into whatsapp|link with phone|steps to log in/i },
  telegram: { host: 'web.telegram.org',  name: 'Telegram',   out: /log in to telegram|scan|qr code to log/i },
  slack:    { host: 'slack.com',          name: 'Slack',      out: /sign in to slack|enter your workspace/i },
  discord:  { host: 'discord.com',        name: 'Discord',    out: /^login|log in\b.*password|verify|create an account/i },
  teams:    { host: 'teams.microsoft.com',name: 'Teams',      out: /sign in|enter your email/i },
  googlechat:{ host: 'chat.google.com',   name: 'Google Chat',out: /sign in|choose an account/i },
};

/** One keep-alive sweep. Reloads each open chat-app tab and reports its state. Safe if Chrome is closed. */
export async function keepChatAppsAlive({ log = () => {} } = {}) {
  let browser;
  try { browser = await connect(); } catch { log('keep-alive: posting Chrome not open, skipped'); return { ran: false }; }
  const result = { ran: true, refreshed: [], droppedOut: [] };
  try {
    const pages = browser.contexts().flatMap((c) => c.pages());
    for (const [id, app] of Object.entries(CHAT_APPS)) {
      const page = pages.find((p) => { try { return p.url().includes(app.host); } catch { return false; } });
      if (!page || page.isClosed()) continue;
      try {
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
        await page.waitForTimeout(2500);
        const txt = await page.evaluate(() => document.body.innerText.slice(0, 3000)).catch(() => '');
        if (app.out.test(txt)) { result.droppedOut.push(app.name); log(`keep-alive: ${app.name} is SIGNED OUT -- sign in again in the posting Chrome`); }
        else { result.refreshed.push(app.name); log(`keep-alive: ${app.name} refreshed`); }
      } catch (e) { log(`keep-alive: ${app.name} reload failed (${e.message.split('\n')[0].slice(0, 60)})`); }
    }
  } finally { await browser.close().catch(() => {}); }   // disconnect only; tabs stay open
  return result;
}

let timer = null;
/** Run the sweep every `everyMs` (default 4h). The first run is delayed so startup isn't slowed. */
export function startChatKeepAlive(everyMs = Number(process.env.CHAT_KEEPALIVE_MS) || 4 * 3600_000, { log = () => {} } = {}) {
  if (timer) return;
  const tick = () => keepChatAppsAlive({ log }).catch(() => {});
  timer = setInterval(tick, everyMs);
  if (timer.unref) timer.unref();
  setTimeout(tick, 60_000);   // first sweep a minute after boot
  log(`chat keep-alive on: every ${Math.round(everyMs / 3600_000)}h`);
}
