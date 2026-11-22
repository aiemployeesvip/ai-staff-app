// Official Google API calls, using the token we got through google-auth.cjs.
// Nothing here scripts a web page -- these are the same REST APIs Google wants desktop
// apps to use. Each call gets a fresh access token (auto-refreshed) and returns plain data
// the app (or Morgan) can act on.
const { accessToken } = require('./google-auth.cjs');

async function gapi(url, { method = 'GET', query, json, headers, body } = {}) {
  const token = await accessToken();
  const full = query ? `${url}?${new URLSearchParams(query)}` : url;
  const h = { Authorization: `Bearer ${token}`, ...(headers || {}) };
  if (json !== undefined) { h['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  const r = await fetch(full, { method, headers: h, body });
  const text = await r.text();
  let data; try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  if (!r.ok) {
    const msg = (data.error && (data.error.message || data.error)) || `Google API returned ${r.status}.`;
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  return data;
}

// ---------------------------------------------------------------- Calendar
const calendar = {
  // Upcoming events (default: next 10 from the primary calendar).
  async list({ calendarId = 'primary', max = 10, from } = {}) {
    const data = await gapi(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`, {
      query: { timeMin: from || new Date().toISOString(), maxResults: String(max), singleEvents: 'true', orderBy: 'startTime' },
    });
    return (data.items || []).map((e) => ({
      id: e.id, title: e.summary || '(no title)',
      start: e.start && (e.start.dateTime || e.start.date),
      end: e.end && (e.end.dateTime || e.end.date),
      location: e.location || null, link: e.htmlLink,
    }));
  },
  // Book an appointment. start/end are ISO strings (e.g. "2026-11-20T14:00:00-05:00").
  async create({ calendarId = 'primary', title, start, end, description, location, attendees } = {}) {
    if (!title || !start || !end) throw new Error('An event needs a title, a start, and an end.');
    const event = {
      summary: title, description, location,
      start: { dateTime: start }, end: { dateTime: end },
      attendees: (attendees || []).map((email) => ({ email })),
    };
    const data = await gapi(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`, { method: 'POST', json: event });
    return { id: data.id, link: data.htmlLink };
  },
};

// ---------------------------------------------------------------- Gmail
function rfc2822({ to, subject, body, from }) {
  const lines = [
    `To: ${to}`,
    from ? `From: ${from}` : null,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '', body,
  ].filter((x) => x !== null);
  return Buffer.from(lines.join('\r\n'), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const gmail = {
  async send({ to, subject, body, from } = {}) {
    if (!to || !subject) throw new Error('An email needs a recipient and a subject.');
    const data = await gapi('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', json: { raw: rfc2822({ to, subject, body: body || '', from }) } });
    return { id: data.id, threadId: data.threadId };
  },
  // Reading the inbox needs the RESTRICTED gmail.readonly scope (6-week review + paid CASA audit), which
  // we deliberately don't request. If you ever need it, add the scope in google-auth.cjs and plan for CASA.
  async list() {
    throw new Error('Reading the Gmail inbox is turned off: it needs a restricted Google scope (and audit) we don\'t request. Morgan can send mail, not read your inbox.');
  },
};

// ---------------------------------------------------------------- YouTube
const youtube = {
  // Who am I on YouTube (confirms the channel the uploads will go to).
  async channel() {
    const data = await gapi('https://www.googleapis.com/youtube/v3/channels', { query: { part: 'snippet,statistics', mine: 'true' } });
    const c = (data.items || [])[0];
    if (!c) throw new Error('No YouTube channel on this Google account.');
    return { id: c.id, title: c.snippet.title, subscribers: c.statistics?.subscriberCount, videos: c.statistics?.videoCount };
  },
  // Resumable upload of a local video file. fs is required lazily so this file stays importable
  // even where the main process hasn't loaded it. privacy: 'private' | 'unlisted' | 'public'.
  async upload({ filePath, title, description = '', privacy = 'private', tags } = {}) {
    if (!filePath || !title) throw new Error('A YouTube upload needs a file and a title.');
    const fs = require('node:fs');
    const stat = fs.statSync(filePath);
    const token = await accessToken();
    const meta = { snippet: { title, description, tags: tags || [] }, status: { privacyStatus: privacy } };
    // Step 1: start a resumable session.
    const start = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Upload-Content-Length': String(stat.size), 'X-Upload-Content-Type': 'video/*' },
      body: JSON.stringify(meta),
    });
    if (!start.ok) throw new Error(`Couldn't start the YouTube upload (${start.status}).`);
    const uploadUrl = start.headers.get('location');
    if (!uploadUrl) throw new Error('YouTube did not return an upload URL.');
    // Step 2: send the bytes (one PUT; fine for ordinary video sizes).
    const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'video/*', 'Content-Length': String(stat.size) }, body: fs.createReadStream(filePath), duplex: 'half' });
    const data = await put.json().catch(() => ({}));
    if (!put.ok) throw new Error((data.error && data.error.message) || `YouTube upload failed (${put.status}).`);
    return { id: data.id, link: data.id ? `https://youtu.be/${data.id}` : null };
  },
};

// ---------------------------------------------------------------- Google Ads
// Ads is different: besides OAuth it needs a Google Ads *developer token* (from your Ads
// manager account, approved by Google) and a customer id. We surface a clear message until
// those are set, rather than failing with a cryptic API error.
const ads = {
  async customers() {
    const devToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN;
    if (!devToken) throw new Error('Google Ads also needs a developer token. Add GOOGLE_ADS_DEVELOPER_TOKEN (from your Ads account, API Center) to finish wiring Ads.');
    const token = await accessToken();
    const r = await fetch('https://googleads.googleapis.com/v18/customers:listAccessibleCustomers', {
      headers: { Authorization: `Bearer ${token}`, 'developer-token': devToken },
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((data.error && data.error.message) || `Google Ads returned ${r.status}.`);
    return data.resourceNames || [];
  },
};

const services = { calendar, gmail, youtube, ads };

// Generic dispatch so the renderer can call window.desktop.google.call('calendar','create',{...}).
async function call(service, method, args) {
  const s = services[service];
  if (!s || typeof s[method] !== 'function') throw new Error(`Unknown Google action: ${service}.${method}`);
  return s[method](args || {});
}

module.exports = { ...services, call };
