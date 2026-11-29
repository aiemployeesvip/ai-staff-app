// Google sign-in, done the way Google supports for desktop apps.
//
// Google deliberately blocks sign-in inside embedded Chromium (our Site tabs, and any
// Puppeteer/Playwright/CEF/WebView). You can't fix that with a user agent or a setting.
// So for Google services (Calendar, Gmail, YouTube, Google Ads) we don't script the
// login page at all. Instead:
//   1. open Google's real sign-in page in the user's normal browser (shell.openExternal),
//   2. receive the result on a tiny loopback server (http://127.0.0.1:<random port>),
//   3. use PKCE (no secret needed in the browser),
//   4. exchange the code for tokens and keep them (encrypted) on this computer,
//   5. reach each Google service through its official API (google-api.cjs).
//
// Set up once: create an OAuth client of type "Desktop app" in Google Cloud Console and
// give us its client id (see desktop/GOOGLE_OAUTH_SETUP.md). Nothing here stores a
// password, and we never see the user's Google password.
const { app, shell, safeStorage } = require('electron');
const http = require('node:http');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

// What we ask permission for. Keep this to only the services we actually wire up, so the
// consent screen stays honest and small. Add a scope here when you add a service.
// Minimum scopes on purpose. Everything here is "sensitive" tier (≈10-day verification, no third-party
// security assessment). We deliberately do NOT request gmail.readonly / gmail.modify / Drive — those are
// "restricted" and would force the 6-week review + recurring paid CASA audit. Reading a user's inbox is
// the one thing that needs that tier, so it is handled another way, not added here.
const SCOPES = [
  'openid', 'email', 'profile',
  'https://www.googleapis.com/auth/calendar',          // Calendar: read + book events (sensitive)
  'https://www.googleapis.com/auth/gmail.send',        // Gmail: send mail only (sensitive)
  'https://www.googleapis.com/auth/youtube.upload',    // YouTube: upload videos (sensitive)
  'https://www.googleapis.com/auth/youtube.readonly',  // YouTube: read channel (sensitive)
  'https://www.googleapis.com/auth/adwords',           // Google Ads (sensitive)
];

// ---------------------------------------------------------------- the OAuth client (yours)
// client id/secret come from the Desktop OAuth client you create. A "Desktop app" client's
// secret is not truly secret (Google's own docs distribute it inside installed apps), and
// PKCE is what actually protects the exchange. Easiest: set GOOGLE_OAUTH_CLIENT_ID (and
// GOOGLE_OAUTH_CLIENT_SECRET if the console gave you one). Or drop the JSON the console
// downloads at userData/google-oauth-client.json.
function clientCreds() {
  const id = process.env.GOOGLE_OAUTH_CLIENT_ID;
  if (id) return { id, secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET || '' };
  try {
    const j = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'google-oauth-client.json'), 'utf8'));
    const c = j.installed || j.web || j;
    if (c.client_id) return { id: c.client_id, secret: c.client_secret || '' };
  } catch { /* not configured yet */ }
  return null;
}

// ---------------------------------------------------------------- token storage (encrypted)
const tokenFile = () => path.join(app.getPath('userData'), 'google-tokens.bin');

function saveTokens(t) {
  const json = JSON.stringify(t);
  const enc = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(json) : Buffer.from(json, 'utf8');
  fs.mkdirSync(path.dirname(tokenFile()), { recursive: true });
  fs.writeFileSync(tokenFile(), enc);
}
function loadTokens() {
  try {
    const raw = fs.readFileSync(tokenFile());
    const json = safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8');
    return JSON.parse(json);
  } catch { return null; }
}
function clearTokens() { try { fs.unlinkSync(tokenFile()); } catch { /* already gone */ } }

// ---------------------------------------------------------------- PKCE helpers
const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Small page shown in the user's browser after they finish, so they know to come back.
function doneHtml(ok) {
  return '<!doctype html><meta charset="utf-8"><title>Social Media Manager</title>'
    + '<body style="font:16px/1.6 system-ui,sans-serif;max-width:420px;margin:15vh auto;text-align:center;color:#16181D">'
    + (ok
      ? '<h2 style="margin:0 0 8px">You\'re connected</h2><p>Social Media Manager can now use your Google services. You can close this tab and go back to the app.</p>'
      : '<h2 style="margin:0 0 8px">Sign-in didn\'t finish</h2><p>Close this tab and try Connect Google again in the app.</p>')
    + '</body>';
}

// Start the loopback server and resolve with { redirectUri, waitForCode, close }.
function startLoopback(state) {
  return new Promise((resolve, reject) => {
    let settle;
    const waitForCode = new Promise((res, rej) => { settle = { res, rej }; });
    const server = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname !== '/') { res.writeHead(404); res.end(); return; }
      const code = u.searchParams.get('code');
      const err = u.searchParams.get('error');
      const ok = !!code && u.searchParams.get('state') === state;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(doneHtml(ok));
      if (err) settle.rej(new Error('Google sign-in was cancelled.'));
      else if (!code) settle.rej(new Error('Google did not return a sign-in code.'));
      else if (u.searchParams.get('state') !== state) settle.rej(new Error('Sign-in state did not match. Try again.'));
      else settle.res(code);
    });
    server.on('error', reject);
    // Port 0 => OS picks a free one. 127.0.0.1 keeps it on this machine only.
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({ redirectUri: `http://127.0.0.1:${port}`, waitForCode, close: () => { try { server.close(); } catch { /* */ } } });
    });
    setTimeout(() => settle && settle.rej(new Error('Sign-in timed out. Try again.')), 5 * 60 * 1000);
  });
}

async function postForm(url, params) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.error || `Google returned ${r.status}.`);
  return j;
}

// ---------------------------------------------------------------- public: connect / status / disconnect
async function connect() {
  const creds = clientCreds();
  if (!creds) throw new Error('Google isn\'t set up yet. Add your OAuth client id first (see GOOGLE_OAUTH_SETUP.md).');

  const verifier = b64url(crypto.randomBytes(32));
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  const state = b64url(crypto.randomBytes(16));
  const loop = await startLoopback(state);

  const params = {
    client_id: creds.id,
    redirect_uri: loop.redirectUri,
    response_type: 'code',
    scope: SCOPES.join(' '),
    code_challenge: challenge,
    code_challenge_method: 'S256',
    access_type: 'offline',     // so we get a refresh token
    prompt: 'consent',          // force a refresh token even on re-connect
    state,
  };
  try {
    await shell.openExternal(`${AUTH_URL}?${new URLSearchParams(params)}`);
    const code = await loop.waitForCode;
    const exchangeParams = {
      client_id: creds.id,
      code,
      code_verifier: verifier,
      grant_type: 'authorization_code',
      redirect_uri: loop.redirectUri,
    };
    if (creds.secret) exchangeParams.client_secret = creds.secret;
    const tok = await postForm(TOKEN_URL, exchangeParams);
    const me = await fetch(USERINFO_URL, { headers: { Authorization: `Bearer ${tok.access_token}` } }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    saveTokens({ ...tok, obtained: Date.now(), email: me.email || null, name: me.name || null });
    return { connected: true, email: me.email || null };
  } finally {
    loop.close();
  }
}

function status() {
  const t = loadTokens();
  return { configured: !!clientCreds(), connected: !!t, email: t ? t.email : null };
}

async function disconnect() {
  const t = loadTokens();
  const tok = t && (t.refresh_token || t.access_token);
  if (tok) { try { await fetch(`${REVOKE_URL}?token=${encodeURIComponent(tok)}`, { method: 'POST' }); } catch { /* best effort */ } }
  clearTokens();
  return { connected: false };
}

// A valid access token, refreshed if the old one expired. Used by google-api.cjs.
async function accessToken() {
  const t = loadTokens();
  if (!t) throw new Error('Google isn\'t connected. Open Sign-ins and click Connect Google.');
  const fresh = t.access_token && Date.now() - (t.obtained || 0) < ((t.expires_in || 3600) - 60) * 1000;
  if (fresh) return t.access_token;
  if (!t.refresh_token) throw new Error('Google needs to be reconnected (no refresh token). Click Connect Google again.');
  const creds = clientCreds();
  if (!creds) throw new Error('Google OAuth client is no longer configured.');
  const params = { client_id: creds.id, refresh_token: t.refresh_token, grant_type: 'refresh_token' };
  if (creds.secret) params.client_secret = creds.secret;
  const j = await postForm(TOKEN_URL, params);
  const merged = { ...t, access_token: j.access_token, expires_in: j.expires_in, obtained: Date.now() };
  if (j.refresh_token) merged.refresh_token = j.refresh_token;   // Google may rotate it
  saveTokens(merged);
  return merged.access_token;
}

module.exports = { connect, status, disconnect, accessToken, SCOPES };
