// ============================================================================
//  API client: the ONE place the front end talks to your backend.
//
//  Right now VITE_API_URL is empty, so every function below returns sample
//  data from src/data/mockData.js and changes only live in the browser.
//
//  To connect your backend:
//    1. Copy .env.example to .env.local
//    2. Set VITE_API_URL=http://localhost:8000   (or wherever your backend runs)
//    3. Make your backend answer the endpoints listed next to each function.
//  Nothing else in the app needs to change.
// ============================================================================

import * as mock from '../data/mockData.js';

const API_URL = (import.meta.env && import.meta.env.VITE_API_URL) || '';
export const usingMockData = !API_URL;

// Session token from sign-in. Sent with every request as  Authorization: Bearer <token>
let token = null;
export const setToken = (t) => { token = t; };

async function request(path, options = {}) {
  const res = await fetch(API_URL + path, {
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) {
    let message = `${options.method || 'GET'} ${path} failed: ${res.status}`;
    try { message = (await res.json()).error || message; } catch { /* not JSON */ }
    // Signed out on the server (expired or revoked session): tell the app to show the sign-in screen.
    if (res.status === 401 && token && typeof window !== 'undefined') window.dispatchEvent(new Event('auth:expired'));
    if (res.status === 402 && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('license:blocked', { detail: { status: 402 } }));
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

/** Things that really work against the backend so far (the rest of the app still shows sample data). */
export const LIVE_FEATURES = ['sign-in', 'email', 'computer tasks'];

/** POST /email/sync  → check every mailbox now (Bonsai drafts replies right after) */
export const syncEmailNow = () => (usingMockData ? wait({ results: [] }) : request('/email/sync', { method: 'POST' }));

/** POST /agent/plan  body { command } → { previewId, steps }  (GUI-Owl shows its steps without doing anything) */
export const previewComputerTask = (command) =>
  usingMockData ? wait({ previewId: 'sample', steps: ['(sample mode) connect the backend to preview real GUI-Owl steps'] }) : request('/agent/plan', { method: 'POST', body: { command } });

/** POST /agent/tasks  body { previewId, approved: true }  → runs exactly the previewed steps */
export const runComputerTask = (previewId) =>
  usingMockData ? wait({ ok: true }) : request('/agent/tasks', { method: 'POST', body: { previewId, approved: true } });

/** GET /messages → { ok, apps:[{id,name,signedIn,hasReader,conversations}], settings:{forwardPhone,apps,ignore} } */
export const getChatInbox = () => (usingMockData ? wait(mock.CHAT_INBOX) : request('/messages'));
export const getAllChats = () => (usingMockData ? wait(mock.CHAT_INBOX) : request('/messages?open=1'));
export const getChatThread = (app, withName) => request(`/messages/thread?app=${encodeURIComponent(app)}&with=${encodeURIComponent(withName)}`);
export const sendChatMessage = (app, withName, text) => request('/messages/send', { method: 'POST', body: { app, with: withName, text } });
/** POST /messages/settings  body { forwardPhone, apps, ignore } */
export const saveMessageSettings = (settings) =>
  usingMockData ? wait(settings) : request('/messages/settings', { method: 'POST', body: settings });
/** GET /messages/settings → just the settings (fast; doesn't read the inboxes) */
export const getTextnowStatus = () => (usingMockData ? wait({ captcha: false }) : request('/textnow/status'));
export const getLicense = () => request('/license');
export const activateLicense = (key) => request('/license/activate', { method: 'POST', body: { key } });
export const getTextCommands = () => request('/textnow/commands');
// Train your AI (sample mode pretends to watch a post, so the page can be tried without the backend)
let demoTeach = null;
export const getTeach = () => (usingMockData
  ? wait(demoTeach ? { active: true, site: demoTeach.site, seen: mock.TEACH_DEMO.slice(0, Math.min(5, Math.floor((Date.now() - demoTeach.t) / 1500))) } : { active: false })
  : request('/teach'));
export const startTeach = (site, caption) => (usingMockData ? wait((demoTeach = { site, t: Date.now() }) && { ok: true, site }) : request('/teach/start', { method: 'POST', body: { site, caption } }));
export const stopTeach = (discard = false) => {
  if (!usingMockData) return request('/teach/stop', { method: 'POST', body: { discard } });
  const site = demoTeach?.site; demoTeach = null;
  return wait(discard ? { ok: true, discarded: true } : { ok: true, site, hindsight: true, success: ['Your post is now published'],
    steps: ['click the button "What\'s on your mind?"', 'type into the textbox "What\'s on your mind?"', 'attach the file', 'click the button "Post"'] });
};
export const getLessons = (site) => (usingMockData ? wait(mock.LESSONS.filter((l) => !site || l.site === site)) : request(`/lessons${site ? `?site=${encodeURIComponent(site)}` : ''}`));
export const learnFromLogs = () => (usingMockData ? wait({ learned: [] }) : request('/lessons/learn', { method: 'POST' }));
export const getSignins = () => request('/signins');
export const openSignin = (id) => request('/signins/open', { method: 'POST', body: { id } });
export const openTextnow = () => request('/textnow/open', { method: 'POST' });
export const startTextWatcher = () => request('/textnow/start-watcher', { method: 'POST' });
export const sendTestText = () => request('/textnow/test', { method: 'POST' });
export const getMessageSettings = () =>
  usingMockData ? wait({ forwardPhone: '', commandPhones: [] }) : request('/messages/settings');
/** GET /notifications →{ ok, apps:[{id,name,signedIn,open,items:[{text}]}], settings } */
export const getNotifications = () => (usingMockData ? wait({ ok: true, apps: [] }) : request('/notifications'));

/** Upload one File to the backend; returns { path }. (Real backend only.) */
export const uploadFile = async (file) => {
  if (usingMockData) return wait({ path: `sample://${file.name}` });
  const res = await fetch(`${API_URL}/uploads?name=${encodeURIComponent(file.name)}`, {
    method: 'POST', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: file,
  });
  if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
  return res.json();
};
/** POST /compose  body { items:[{ path, caption, platforms, youtube }] } → posts each to its platforms. */
export const composePost = (items, schedule = null, { live = false, dryRun = false } = {}) =>
  usingMockData ? wait({ results: items.map((i) => ({ path: i.path, ok: true, posted: dryRun ? [] : i.platforms, ready: dryRun ? i.platforms : undefined, scheduled: !!schedule, runAt: schedule })), scheduled: !!schedule })
    : request('/compose', { method: 'POST', body: { items, schedule, live, dryRun } });
/** GET /scheduled-posts → upcoming posts on the social media calendar. */
export const getScheduledPosts = () =>
  usingMockData ? wait([{ id: 's1', runAt: new Date(Date.now() + 864e5).toISOString(), platforms: ['instagram', 'facebook'], caption: 'Fall special', media: 'image' }]) : request('/scheduled-posts');

/** GET /analytics?from=&to= → { posts:[{at,platform,caption,media,likes,comments,shares,views,engagement}], metricsAvailable } */
export const getAnalytics = ({ from, to } = {}) =>
  usingMockData ? wait(mock.ANALYTICS) : request(`/analytics?from=${encodeURIComponent(from || '')}&to=${encodeURIComponent(to || '')}`);

/** POST /generate/image { prompt, size } → { image: dataUrl } (OpenAI text-to-image) */
export const generateImage = (body) => usingMockData ? wait({ image: '' }) : request('/generate/image', { method: 'POST', body });
/** GET /generate/status → which media generators are connected */
export const generatorStatus = () => usingMockData ? wait({ image: null, video: null, threeD: null, note: 'Sample mode — connect a backend to generate.' }) : request('/generate/status');

const wait = (data) => Promise.resolve(structuredCloneSafe(data));
function structuredCloneSafe(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }

// ---------- Reads ----------

/** GET /team  → [{ id, name, roleId, role, status, now, today, ... }] */
export const getTeam = () => (usingMockData ? wait(mock.TEAM) : request('/team'));

/** GET /approvals  → [{ id, memberId, kind, title, why, draft, time }] */
export const getApprovals = () => (usingMockData ? wait(mock.APPROVALS) : request('/approvals'));

/** GET /roles/:memberId/duties  → [{ id, name, desc, on, ask }] */
export const getDuties = (memberId) =>
  usingMockData ? wait(mock.DUTIES[memberId] || mock.DUTIES.ava) : request(`/roles/${memberId}/duties`);

/** GET /chat/:channelId/messages  → [{ from, time, text, card? }] */
export const getMessages = (channelId) =>
  usingMockData ? wait(mock.MESSAGES[channelId] || []) : request(`/chat/${channelId}/messages`);

// ---------- Writes ----------

/** POST /approvals/:id  body { decision: 'approve' | 'decline' } */
export const decideApproval = (id, decision) =>
  usingMockData ? wait({ ok: true }) : request(`/approvals/${id}`, { method: 'POST', body: { decision } });

/** PATCH /team/:id  body { status: 'working' | 'paused' } */
export const setMemberStatus = (id, status) =>
  usingMockData ? wait({ ok: true }) : request(`/team/${id}`, { method: 'PATCH', body: { status } });

/** POST /team/pause-all  body { paused: boolean }  (emergency stop) */
export const setPauseAll = (paused) =>
  usingMockData ? wait({ ok: true }) : request('/team/pause-all', { method: 'POST', body: { paused } });

/** PUT /roles/:memberId/duties  body [{ id, name, on, ask, ... }] */
export const saveDuties = (memberId, duties) =>
  usingMockData ? wait({ ok: true }) : request(`/roles/${memberId}/duties`, { method: 'PUT', body: duties });

/** POST /chat/:channelId/messages  body { text } */
export const postMessage = (channelId, text) =>
  usingMockData ? wait({ ok: true }) : request(`/chat/${channelId}/messages`, { method: 'POST', body: { text } });

/** POST /apps/:id/connect  or  /apps/:id/disconnect */
export const setAppConnected = (id, connected) =>
  usingMockData ? wait({ ok: true }) : request(`/apps/${id}/${connected ? 'connect' : 'disconnect'}`, { method: 'POST' });

// ---------- Task queue ----------

/** GET /tasks  → [{ id, memberId, title, status: 'active'|'queued'|'done', progress?, source }] */
export const getTasks = () => (usingMockData ? wait(mock.TASKS) : request('/tasks'));

/** POST /tasks  body [{ memberId, title, source }]  → created tasks */
export const addTasks = (tasks) =>
  usingMockData ? wait({ ok: true }) : request('/tasks', { method: 'POST', body: tasks });

/** PATCH /tasks/:id  body { status?, memberId?, position? } */
export const updateTask = (id, changes) =>
  usingMockData ? wait({ ok: true }) : request(`/tasks/${id}`, { method: 'PATCH', body: changes });

/** DELETE /tasks/:id */
export const deleteTask = (id) =>
  usingMockData ? wait({ ok: true }) : request(`/tasks/${id}`, { method: 'DELETE' });

/** GET /default-actions  → [{ id, title, memberId, daily }] */
export const getDefaultActions = () => (usingMockData ? wait(mock.DEFAULT_ACTIONS) : request('/default-actions'));

/** PUT /default-actions  body [{ id, title, memberId, daily }] */
export const saveDefaultActions = (list) =>
  usingMockData ? wait({ ok: true }) : request('/default-actions', { method: 'PUT', body: list });

// ---------- Sign in ----------
// Passwords are only ever checked by your backend. The front end never stores them.

const sampleUser = (email, name, business) => ({
  user: { name: name || email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), email, business: business || '[Business name]', role: 'Owner' },
  token: 'sample-token',
});

/** POST /auth/login  body { email, password }  → { user: { name, email, business, role }, token } */
export const login = ({ email, password }) =>
  usingMockData ? wait(sampleUser(email)) : request('/auth/login', { method: 'POST', body: { email, password } });

/** POST /auth/signup  body { name, business, email, password }  → { user, token } */
export const signup = ({ name, business, email, password }) =>
  usingMockData ? wait(sampleUser(email, name, business)) : request('/auth/signup', { method: 'POST', body: { name, business, email, password } });

/** POST /auth/forgot  body { email }  → sends a reset link by email */
export const forgotPassword = (email) =>
  usingMockData ? wait({ ok: true }) : request('/auth/forgot', { method: 'POST', body: { email } });

/** POST /auth/logout */
export const logout = () => (usingMockData ? wait({ ok: true }) : request('/auth/logout', { method: 'POST' }));

/** Sign in with Google / Microsoft / Apple: the browser goes to
 *  GET /auth/oauth/:provider  and your backend sends it back to  /#/login?token=...  when done. */
export const oauthSignInUrl = (provider) => (usingMockData ? null : `${API_URL}/auth/oauth/${provider}`);

// ---------- Social media ----------

/** GET /social  → { [platformId]: { account, managedBy, perms, askFirst, since } } */
export const getSocialAccounts = () => (usingMockData ? wait(mock.SOCIAL_CONNECTED) : request('/social'));

/** Connecting sends the browser to the platform to log in and approve access:
 *  GET /social/:platform/connect?perms=post,reply&managedBy=mira&askFirst=1
 *  Your backend handles the platform's OAuth and sends the browser back to  /#/social?connected=<platform>  */
export const socialConnectUrl = (platform, settings) =>
  usingMockData ? null : `${API_URL}/social/${platform}/connect?${new URLSearchParams({
    perms: Object.keys(settings.perms).filter((k) => settings.perms[k]).join(','),
    managedBy: settings.managedBy || '', askFirst: settings.askFirst ? '1' : '0',
  })}`;

/** PATCH /social/:platform  body { managedBy?, perms?, askFirst? } */
export const updateSocialAccount = (platform, changes) =>
  usingMockData ? wait({ ok: true }) : request(`/social/${platform}`, { method: 'PATCH', body: changes });

/** DELETE /social/:platform  (disconnect and revoke access) */
export const disconnectSocial = (platform) =>
  usingMockData ? wait({ ok: true }) : request(`/social/${platform}`, { method: 'DELETE' });

/** GET /auth/me  → { name, email, business, role }  (used after Google/Microsoft/Apple sign-in) */
export const getMe = () => request('/auth/me');

// ---------- Business email ----------

/** GET /email/mailboxes  → [{ id, provider, address, members, perms, sendMode, dailyLimit, signature, since }] */
export const getMailboxes = () => (usingMockData ? wait(mock.MAILBOXES) : request('/email/mailboxes'));

/** Gmail / Outlook: the browser goes to
 *  GET /email/connect/:provider?members=mira,ava&perms=read,draft,send&sendMode=ask
 *  Your backend runs Google / Microsoft sign-in (OAuth) and sends the browser back to  /#/email?connected=1  */
export const emailConnectUrl = (provider, settings) =>
  usingMockData ? null : `${API_URL}/email/connect/${provider}?${new URLSearchParams({
    members: settings.members.join(','),
    perms: Object.keys(settings.perms).filter((k) => settings.perms[k]).join(','),
    sendMode: settings.sendMode,
  })}`;

/** POST /email/mailboxes  body { provider: 'imap', address, password, imapHost, imapPort, smtpHost, smtpPort, members, perms, sendMode }
 *  The backend tests the login and stores the password encrypted. The front end never keeps it. */
export const addImapMailbox = (body) =>
  usingMockData ? wait({ ok: true }) : request('/email/mailboxes', { method: 'POST', body });

/** PATCH /email/mailboxes/:id  body { members?, perms?, sendMode?, dailyLimit?, signature? } */
export const updateMailbox = (id, changes) =>
  usingMockData ? wait({ ok: true }) : request(`/email/mailboxes/${id}`, { method: 'PATCH', body: changes });

/** DELETE /email/mailboxes/:id  (disconnect and revoke access) */
export const removeMailbox = (id) =>
  usingMockData ? wait({ ok: true }) : request(`/email/mailboxes/${id}`, { method: 'DELETE' });

/** GET /email/threads  → [{ id, mailbox, from, fromAddr, subject, time, body, handledBy, status, draft?, why?, reply?, note? }] */
export const getEmails = () => (usingMockData ? wait(mock.EMAILS) : request('/email/threads'));

/** POST /email/threads/:id/send  body { text, confirmedRisky? }  (you approved the AI's draft, maybe after editing it) */
export const sendEmailDraft = (id, text, confirmedRisky = false) =>
  usingMockData ? wait({ ok: true }) : request(`/email/threads/${id}/send`, { method: 'POST', body: { text, confirmedRisky } });

/** DELETE /email/threads/:id/draft  (throw the draft away; the email is handed to you) */
export const discardEmailDraft = (id) =>
  usingMockData ? wait({ ok: true }) : request(`/email/threads/${id}/draft`, { method: 'DELETE' });

// ---------- "Use your own keys" ----------
// Keys and secrets go straight to your backend, which must test them, store them
// encrypted, and never send secrets back to the browser.

/** POST /social/:platform/keys  body { keys: {...}, perms, managedBy, askFirst }
 *  → { account }            connected
 *  → { redirectUrl }        one more sign-in needed (e.g. YouTube with your own Google client) */
export const connectSocialWithKeys = (platform, body) =>
  usingMockData
    ? wait({ account: body.keys.handle || body.keys.username || '[Business name]' })
    : request(`/social/${platform}/keys`, { method: 'POST', body });

/** POST /email/mailboxes  body { provider: 'microsoft', method: 'own-app', address, tenantId, clientId, clientSecret, members, perms, sendMode }
 *  The backend tests access to that mailbox with the business's own Microsoft app. */
export const addMicrosoftAppMailbox = (body) =>
  usingMockData ? wait({ ok: true }) : request('/email/mailboxes', { method: 'POST', body });

// ---------- Paid ads ----------
// Your backend MUST enforce the monthly cap and "ask first" rules itself. The
// browser only shows them. Pausing ads and lowering budgets are always allowed.

/** GET /ads/accounts  → { [platformId]: { account, managedBy, monthlyCap, spent, maxChangePct, askFirst, method, since } } */
export const getAdAccounts = () => (usingMockData ? wait(mock.AD_ACCOUNTS) : request('/ads/accounts'));

/** GET /ads/campaigns  → [{ id, platform, name, where, status: 'active'|'paused', daily, spent, results }] */
export const getCampaigns = () => (usingMockData ? wait(mock.CAMPAIGNS) : request('/ads/campaigns'));

/** One-click: GET /ads/connect/:platform?monthlyCap=2000&...  → platform sign-in → back to /#/ads?connected=<platform> */
export const adsConnectUrl = (platform, settings) =>
  usingMockData ? null : `${API_URL}/ads/connect/${platform}?${new URLSearchParams({
    monthlyCap: settings.monthlyCap, maxChangePct: settings.maxChangePct, managedBy: settings.managedBy || '',
    askFirst: Object.keys(settings.askFirst).filter((k) => settings.askFirst[k]).join(','),
  })}`;

/** POST /ads/:platform/keys  body { keys, monthlyCap, maxChangePct, managedBy, askFirst }  → { account } or { redirectUrl } */
export const connectAdsWithKeys = (platform, body) =>
  usingMockData ? wait({ account: body.keys.customerId || body.keys.adAccountId || body.keys.accountId || '[Business name]' })
    : request(`/ads/${platform}/keys`, { method: 'POST', body });

/** PATCH /ads/accounts/:platform  body { monthlyCap?, maxChangePct?, managedBy?, askFirst? } */
export const updateAdAccount = (platform, changes) =>
  usingMockData ? wait({ ok: true }) : request(`/ads/accounts/${platform}`, { method: 'PATCH', body: changes });

/** DELETE /ads/accounts/:platform  (disconnect; running campaigns are NOT stopped on the platform) */
export const disconnectAds = (platform) =>
  usingMockData ? wait({ ok: true }) : request(`/ads/accounts/${platform}`, { method: 'DELETE' });

/** PATCH /ads/campaigns/:id  body { status: 'active' | 'paused' } */
export const setCampaignStatus = (id, status) =>
  usingMockData ? wait({ ok: true }) : request(`/ads/campaigns/${id}`, { method: 'PATCH', body: { status } });

/** POST /ads/pause-all  (pauses every campaign on every connected ad platform) */
export const pauseAllAds = () => (usingMockData ? wait({ ok: true }) : request('/ads/pause-all', { method: 'POST' }));

// ---------- Hiring real people ----------
// The AI never rejects a candidate. Only a person can move someone to "declined".
// Your backend should log every screening result with its evidence (for audits).

/** GET /hiring/jobs → [{ id, title, location, type, pay, status, description, mustHaves, niceToHaves, postedTo, interview }] */
export const getJobs = () => (usingMockData ? wait(mock.JOBS) : request('/hiring/jobs'));

/** POST /hiring/jobs  body job  → backend publishes it to the careers page (with Google for Jobs markup
 *  + Google Indexing API ping) and to the connected hiring software, which posts to Indeed etc. */
export const createJob = (job) => (usingMockData ? wait({ ok: true }) : request('/hiring/jobs', { method: 'POST', body: job }));

/** PATCH /hiring/jobs/:id  body { status?, ...fields }  ('closed' removes it everywhere) */
export const updateJob = (id, changes) =>
  usingMockData ? wait({ ok: true }) : request(`/hiring/jobs/${id}`, { method: 'PATCH', body: changes });

/** POST /hiring/jobs/draft  body { title, notes }  → { description, mustHaves, niceToHaves }  (AI writes the post) */
export const draftJob = ({ title }) =>
  usingMockData ? wait(null) : request('/hiring/jobs/draft', { method: 'POST', body: { title } });

/** GET /hiring/candidates → [{ id, jobId, name, source, applied, stage, checks, niceHits, summary, resume, interviewAt }] */
export const getCandidates = () => (usingMockData ? wait(mock.CANDIDATES) : request('/hiring/candidates'));

/** PATCH /hiring/candidates/:id  body { stage, note? }  (a person moved them) */
export const updateCandidate = (id, changes) =>
  usingMockData ? wait({ ok: true }) : request(`/hiring/candidates/${id}`, { method: 'PATCH', body: changes });

/** POST /hiring/candidates/:id/invite  → AI emails/texts the candidate open interview times from your calendar */
export const inviteToInterview = (id) =>
  usingMockData ? wait({ ok: true }) : request(`/hiring/candidates/${id}/invite`, { method: 'POST' });

/** POST /hiring/candidates/:id/decline  body { sendNote: boolean }  (only ever called by a person) */
export const declineCandidate = (id, sendNote) =>
  usingMockData ? wait({ ok: true }) : request(`/hiring/candidates/${id}/decline`, { method: 'POST', body: { sendNote } });

/** POST /hiring/apps/:id  body { keys }  → connect hiring software with its API key */
export const connectHiringApp = (id, keys) =>
  usingMockData ? wait({ ok: true }) : request(`/hiring/apps/${id}`, { method: 'POST', body: { keys } });

/** DELETE /hiring/apps/:id */
export const disconnectHiringApp = (id) =>
  usingMockData ? wait({ ok: true }) : request(`/hiring/apps/${id}`, { method: 'DELETE' });

/** PUT /hiring/settings  body { tellCandidates, blind, replyWithin } */
export const saveHiringSettings = (s) =>
  usingMockData ? wait({ ok: true }) : request('/hiring/settings', { method: 'PUT', body: s });

// ---------- Browser agent (helper app on the customer's computer) ----------
// The helper pairs with your backend, pulls APPROVED tasks only, and reports each step.
// Protocol for the helper: docs/browser-agent.md

/** GET /agent  → { helper: { paired, online, computer, version, lastSeen, paused }, sites: { [id]: { allowed, loggedIn, checked } }, limits } */
export const getAgent = () => (usingMockData ? wait({ helper: mock.AGENT_HELPER }) : request('/agent'));

/** POST /agent/pair  → { code, expiresIn }  (customer types this code into the helper app) */
export const pairAgent = () =>
  usingMockData ? wait({ code: String(Math.floor(100000 + Math.random() * 900000)), expiresIn: 600 }) : request('/agent/pair', { method: 'POST' });

/** DELETE /agent  (unpair the helper; it can't do anything after this) */
export const unpairAgent = () => (usingMockData ? wait({ ok: true }) : request('/agent', { method: 'DELETE' }));

/** PATCH /agent  body { paused?, limits? } */
export const updateAgent = (changes) =>
  usingMockData ? wait({ ok: true }) : request('/agent', { method: 'PATCH', body: changes });

/** PUT /agent/sites/:site  body { allowed, riskAccepted }  (turn a site on/off for the agent) */
export const setAgentSite = (site, body) =>
  usingMockData ? wait({ ok: true }) : request(`/agent/sites/${site}`, { method: 'PUT', body });

/** POST /agent/sites/:site/check  → { loggedIn }  (helper opens the site and looks) */
export const checkAgentSite = (site) =>
  usingMockData ? wait({ loggedIn: true }) : request(`/agent/sites/${site}/check`, { method: 'POST' });

/** POST /agent/sites/:site/open-login  (helper opens the site's login page so the customer can sign in) */
export const openAgentLogin = (site) =>
  usingMockData ? wait({ ok: true }) : request(`/agent/sites/${site}/open-login`, { method: 'POST' });

/** GET /agent/tasks  → [{ id, site, kind, title, content, status, steps, needsYou?, proof?, cost? }] */
export const getAgentTasks = () => (usingMockData ? wait(mock.AGENT_TASKS) : request('/agent/tasks'));

/** POST /agent/tasks  body { site, kind, title, content, images?, cost?, approved }  → { id } */
export const createAgentTask = (task) =>
  usingMockData ? wait({ ok: true }) : request('/agent/tasks', { method: 'POST', body: task });

/** POST /agent/tasks/:id/approve  body { maxCost? }  (the exact content is locked at this point) */
export const approveAgentTask = (id, maxCost) =>
  usingMockData ? wait({ ok: true }) : request(`/agent/tasks/${id}/approve`, { method: 'POST', body: { maxCost } });

/** POST /agent/tasks/:id/continue  (the person finished the step the agent asked for) */
export const continueAgentTask = (id) =>
  usingMockData ? wait({ ok: true }) : request(`/agent/tasks/${id}/continue`, { method: 'POST' });

/** POST /agent/tasks/:id/stop */
export const stopAgentTask = (id) =>
  usingMockData ? wait({ ok: true }) : request(`/agent/tasks/${id}/stop`, { method: 'POST' });

/** POST /agent/stop-all  (also sent when the whole team is paused) */
export const stopAllAgentTasks = () =>
  usingMockData ? wait({ ok: true }) : request('/agent/stop-all', { method: 'POST' });

// ---------- Payment methods ----------
// Card numbers never come to this app or the backend: a real card is added with the payment
// processor's own secure form (e.g. Stripe Elements + a SetupIntent), which returns only a reference.

/** GET /billing/cards → [{ id, kind, brand, last4, exp, name, isDefault }] */
export const getPaymentMethods = () => request('/billing/cards');

/** POST /billing/cards/setup → { clientSecret }  (start the processor's secure "add card" form) */
export const startCardSetup = () => request('/billing/cards/setup', { method: 'POST' });

/** DELETE /billing/cards/:id */
export const removePaymentMethod = (id) =>
  usingMockData ? wait({ ok: true }) : request(`/billing/cards/${id}`, { method: 'DELETE' });

/** POST /billing/cards/:id/default */
export const setDefaultPaymentMethod = (id) =>
  usingMockData ? wait({ ok: true }) : request(`/billing/cards/${id}/default`, { method: 'POST' });

/** PUT /billing/rules  body [{ id, card, monthlyLimit, askEach }]  (which card pays for what, and the limits) */
export const saveSpendRules = (rules) =>
  usingMockData ? wait({ ok: true }) : request('/billing/rules', { method: 'PUT', body: rules.map(({ id, card, monthlyLimit, askEach }) => ({ id, card, monthlyLimit, askEach })) });

/** GET /billing/charges → [{ id, date, what, rule, who, amount, card }] */
export const getCharges = () => request('/billing/charges');

// ---------- AI Business Manager ----------

/** POST /manager/route  body { text, team: [{ id, name, role, duties }] }
 *  → { reply, assignments: [{ memberId, title, when }], unsure: [text] }  (Bonsai decides who does what) */
export const routeWithManager = (text, team) =>
  usingMockData ? Promise.reject(new Error('sample mode')) : request('/manager/route', { method: 'POST', body: { text, team } });

/** POST /google/plan  body { text, nowISO } → { action: { service, method, args, summary } | null }
 *  Parses a request into one Google action (Calendar/Gmail) to confirm; it does NOT perform it. */
export const planGoogleAction = (text) =>
  usingMockData ? Promise.resolve({ action: null }) : request('/google/plan', { method: 'POST', body: { text, nowISO: new Date().toISOString() } });

/** POST /broadcast  body { text, image?, video?, platforms? }
 *  → { queued: [{ platform, taskId }], skipped: [{ platform, why }] }  (one approval-pending post per platform) */
export const broadcast = (body) =>
  usingMockData ? Promise.reject(new Error('sample mode')) : request('/broadcast', { method: 'POST', body });

/** POST /roles  body { role, member }  (save a role you created; not built in the live server yet) */
export const createRole = (body) =>
  usingMockData ? wait({ ok: true }) : request('/roles', { method: 'POST', body });

// ---------- AI connections (Setup → AI connections) ----------
// Sample mode keeps these in the browser only; with the backend, keys are checked and stored encrypted on the server.

/** GET /ai/connections → { providers, brain, connections: [{ id, connected, model, models, baseUrl, status }] } */
export const getAiConnections = () => request('/ai/connections');
/** PUT /ai/connections/:provider  body { apiKey?, baseUrl?, model? } → tests it, saves it → { ok, model, models } */
export const saveAiConnection = (provider, body) => request(`/ai/connections/${provider}`, { method: 'PUT', body });
/** DELETE /ai/connections/:provider */
export const removeAiConnection = (provider) => request(`/ai/connections/${provider}`, { method: 'DELETE' });
/** POST /ai/brain  body { provider } ('bonsai' or a connected provider) */
export const setAiBrain = (provider) => request('/ai/brain', { method: 'POST', body: { provider } });
/** POST /ai/chat  body { role: 'betting' | 'video', messages: [{ role, content, images? }], context? } → { text, by } */
export const aiChat = (body) => request('/ai/chat', { method: 'POST', body });

// ---------- Blake (Betting Manager): live lines from The Odds API ----------
export const getOddsKeyStatus = () => request('/betting/key');
export const saveOddsKey = (key) => request('/betting/key', { method: 'PUT', body: { key } });
export const removeOddsKey = () => request('/betting/key', { method: 'DELETE' });
/** GET /betting/odds?sport=nfl → { sport, label, games: [{ home, away, start, books: [{ name, moneyline, spread, total }] }], remaining } */
export const getOdds = (sport) => request(`/betting/odds?sport=${encodeURIComponent(sport)}`);

// ---------- Remy (Multimedia Creator): image to image ----------
/** POST /video/image-edit  body { image: dataUrl, prompt, size? } → { image: dataUrl } */
export const imageToImage = (body) => request('/video/image-edit', { method: 'POST', body });

// ---------- Theo (Sales Executive): products ----------
export const getListings = () => request('/listings');
export const saveListing = (listing) => request(`/listings/${listing.id}`, { method: 'PUT', body: listing });
export const deleteListing = (id) => request(`/listings/${id}`, { method: 'DELETE' });

// ---------- Elliot (Researcher): answers from real sources ----------
/** POST /research/ask  body { question, history, sources? } → { text, by, query, sources: [{ n, title, url, source, year, authors, snippet, kind }], failed } */
export const askResearch = (body) => request('/research/ask', { method: 'POST', body });

// ---------- Sloane (Shopping Manager): product comparison with live prices (SerpApi key) ----------
export const getShoppingKeyStatus = () => request('/shopping/key');
export const saveShoppingKey = (key) => request('/shopping/key', { method: 'PUT', body: { key } });
export const removeShoppingKey = () => request('/shopping/key', { method: 'DELETE' });
/** POST /shopping/compare  body { question, history } → { text, by, query, max, offers: [{ n, title, store, price, priceText, url, rating, reviews, thumbnail, delivery }], links } */
export const compareProducts = (body) => request('/shopping/compare', { method: 'POST', body });

// ---------- Remy (Multimedia Creator): local GPU setup ----------
export const getGpuInfo = () => request('/gpu/info');
export const saveComfyUrl = (url) => request('/gpu/comfy', { method: 'PUT', body: { url } });
/** GET /research/keys → { github, semanticscholar, githubUser }  ·  PUT/DELETE /research/keys/:name  body { key } */
export const getResearchKeys = () => request('/research/keys');
export const saveResearchKey = (name, key) => request(`/research/keys/${name}`, { method: 'PUT', body: { key } });
export const removeResearchKey = (name) => request(`/research/keys/${name}`, { method: 'DELETE' });

// ---------- Maya (Groceries Manager): the list and Kroger prices ----------
export const getGroceryList = () => request('/groceries/list');
export const saveGroceryList = (items) => request('/groceries/list', { method: 'PUT', body: { items } });
/** GET /groceries/kroger → { connected, store: { id, name, address }, zip } */
export const getKroger = () => request('/groceries/kroger');
/** PUT /groceries/kroger  body { clientId, clientSecret, zip } → { connected, store, stores: [...] } */
export const connectKroger = (body) => request('/groceries/kroger', { method: 'PUT', body });
export const findKrogerStores = (zip) => request(`/groceries/kroger/stores?zip=${encodeURIComponent(zip)}`);
export const pickKrogerStore = (store) => request('/groceries/kroger/store', { method: 'PUT', body: { store } });
export const removeKroger = () => request('/groceries/kroger', { method: 'DELETE' });
/** POST /groceries/prices  body { items: ['milk', …] } → { store, results: [{ item, products: [{ name, size, regular, promo, url, image, aisle }] }] } */
export const groceryPrices = (items) => request('/groceries/prices', { method: 'POST', body: { items } });

// ---------- Jules (Crypto Manager): live prices (CoinGecko, no key) ----------
/** GET /crypto/prices?coins=bitcoin eth → { coins: [{ id, name, price, change24h, marketCap }], at } */
export const getCryptoPrices = (coins = '') => request(`/crypto/prices?coins=${encodeURIComponent(coins)}`);

// ---------- Voice (speak or type to control the app) ----------
/** POST /voice/command?team=…  body = audio bytes → { heard, reply, assignments, unsure } */
export const voiceCommand = async (blob, team) => {
  if (usingMockData) throw new Error('Voice needs the backend. Run the app in live mode.');
  const res = await fetch(`${API_URL}/voice/command?team=${encodeURIComponent(JSON.stringify(team || []))}`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'audio/webm', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: blob,
  });
  if (!res.ok) { let m = `Voice command failed (${res.status}).`; try { m = (await res.json()).error || m; } catch { /* not JSON */ } throw new Error(m); }
  return res.json();
};
/** POST /voice/speak  body { text, voice? } → a WAV audio Blob */
export const voiceSpeak = async (text, voice) => {
  if (usingMockData) throw new Error('Voice needs the backend. Run the app in live mode.');
  const res = await fetch(`${API_URL}/voice/speak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ text, voice }),
  });
  if (!res.ok) throw new Error(`Couldn’t play the reply (${res.status}).`);
  return res.blob();
};
/** Same, but returns an object URL you can play/download. */
export const speakUrl = async (text, voice) => URL.createObjectURL(await voiceSpeak(text, voice));

// ---------- Onboarding ----------
/** GET /onboarding  → { completed, agreement, phoneChoice } */
export const getOnboarding = () => (usingMockData ? wait({ completed: false, agreement: null, phoneChoice: null }) : request('/onboarding'));
/** PUT /onboarding  body { step?, agreed?, phoneChoice? }  (step by step updates) */
export const updateOnboarding = (body) => (usingMockData ? wait({ ok: true }) : request('/onboarding', { method: 'PUT', body }));
/** POST /onboarding/complete  (mark as done, agreement is immutable in backend) */
export const completeOnboarding = () => (usingMockData ? wait({ ok: true }) : request('/onboarding/complete', { method: 'POST' }));
