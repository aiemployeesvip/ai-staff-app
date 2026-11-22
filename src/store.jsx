// App-wide state: the team, approvals, emergency stop, chat posts, connected apps.
// Pages read from here with useStore(). Every change is also sent to the
// backend through src/api/client.js (which does nothing while using sample data).

import { aisleOf } from './data/groceries.js';
import { agentBlockedBy } from './data/capabilities.js';
import { createContext, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import * as api from './api/client.js';
import * as mock from './data/mockData.js';
import * as agentData from './data/browserAgent.js';
import * as payments from './data/payments.js';

// Keep the signed-in session across page reloads. "Keep me signed in" uses
// localStorage; otherwise sessionStorage (cleared when the browser closes).
const SESSION_KEY = 'session';
function loadSession() {
  for (const store of ['localStorage', 'sessionStorage']) {
    try {
      const raw = window[store].getItem(SESSION_KEY);
      if (raw) { const s = JSON.parse(raw); api.setToken(s.token); return s.user; }
    } catch { /* storage blocked: just sign in again */ }
  }
  return null;
}
function saveSession(session, remember) {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.sessionStorage.removeItem(SESSION_KEY);
    if (session) window[remember ? 'localStorage' : 'sessionStorage'].setItem(SESSION_KEY, JSON.stringify(session));
  } catch { /* ignore */ }
}

const LIVE = !api.usingMockData;

/** Load everything that's live from the backend. Each part fails on its own (e.g. GUI-Owl missing). */
async function loadLive(dispatch) {
  const [mailboxes, emails, tasks, agent, onboarding] = await Promise.allSettled([api.getMailboxes(), api.getEmails(), api.getAgentTasks(), api.getAgent(), api.getOnboarding()]);
  const data = {};
  if (mailboxes.status === 'fulfilled') data.mailboxes = mailboxes.value;
  if (emails.status === 'fulfilled') data.emails = emails.value;
  if (tasks.status === 'fulfilled') data.agentTasks = tasks.value;
  if (agent.status === 'fulfilled') { data.agent = agent.value.helper; data.bonsaiOnline = agent.value.bonsai; }
  if (onboarding.status === 'fulfilled') data.onboarding = onboarding.value;
  dispatch({ type: 'liveData', data });
}

const initial = {
  // Demo builds (VITE_DEMO=1, sample data only) skip sign-in and open straight into the app.
  user: loadSession() || (import.meta.env?.VITE_DEMO === '1' ? { name: 'Demo Owner', email: 'demo@example.com', business: 'Demo Business', role: 'Owner' } : null),
  onboarding: { completed: false, agreement: null, phoneChoice: null },   // stored in backend
  pendingOnboarding: false,   // set only right after a NEW signup, so returning users are never forced into onboarding
  social: mock.SOCIAL_CONNECTED,
  // Live mode (backend connected): email and computer tasks come from the server, never sample data.
  mailboxes: LIVE ? [] : mock.MAILBOXES,
  adAccounts: mock.AD_ACCOUNTS,
  jobs: mock.JOBS,
  agent: LIVE ? { paired: false, online: false, live: true, computer: 'this computer' } : agentData.AGENT_HELPER,
  bonsaiOnline: null,
  agentSites: agentData.AGENT_SITE_ACCESS,
  agentLimits: agentData.AGENT_LIMITS,
  agentTasks: LIVE ? [] : agentData.AGENT_TASKS,
  paymentMethods: payments.PAYMENT_METHODS,
  spendRules: payments.SPEND_RULES,
  charges: payments.CHARGES,
  // Maya's grocery list. Sample mode starts with a few items; with the backend it's loaded from (and saved to) the server.
  groceryList: LIVE ? [] : [
    { id: 'g1', name: 'Milk', qty: '1 gallon', aisle: 'Dairy & eggs', note: '', done: false, addedBy: 'You' },
    { id: 'g2', name: 'Eggs', qty: '1 dozen', aisle: 'Dairy & eggs', note: '', done: false, addedBy: 'You' },
    { id: 'g3', name: 'Bananas', qty: '', aisle: 'Produce', note: '', done: false, addedBy: 'Maya' },
    { id: 'g4', name: 'Coffee', qty: '2 lb', aisle: 'Pantry', note: 'Check Ibotta for a coffee offer', done: false, addedBy: 'You' },
    { id: 'g5', name: 'Paper towels', qty: '12 pack', aisle: 'Household', note: '', done: true, addedBy: 'Maya' },
  ],
  groceryError: null,
  studio: { uploads: [], msgs: [] },   // Remy's Studio chat: photos/clips you added and the conversation (this window only)
  editorImage: null,   // an image handed to Remy's Image editor: { src, name }
  listings: [],        // products Theo (Sales Executive) lists on marketplaces (Products tab)
  customRoles: [],     // roles you created (Create a role on Morgan's page)
  managerChat: [{ from: 'morgan', at: '9:00 AM', text: "Hi! I'm Morgan, your AI Business Manager. Tell me what you need in plain words, like \"post the fall special on Instagram Thursday and send invoice reminders tomorrow\", and I'll hand each part to the right person and schedule it. Ask \"what's everyone doing?\" any time for an update." }],
  candidates: mock.CANDIDATES,
  hiringApps: { workable: { account: 'yourbusiness.workable.com', since: 'Oct 28' } },
  hiringSettings: mock.HIRING_SETTINGS,
  campaigns: mock.CAMPAIGNS,
  emails: LIVE ? [] : mock.EMAILS,
  team: mock.TEAM,
  approvals: mock.APPROVALS,
  pausedAll: false,
  location: 'main',
  duties: { ava: mock.DUTIES.ava },
  posted: {},            // channelId -> [text]
  apps: Object.fromEntries(mock.APPS.map((a) => [a.id, !!a.connected])),
  tasks: mock.TASKS,
  defaultActions: mock.DEFAULT_ACTIONS,
};

// Sample mode only: pretend the helper app runs an approved task, step by step.
const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const timers = {};
const siteFor = (id) => agentData.BROWSER_SITES.find((s) => s.id === id);
function simulateAgentTask(dispatch, task) {
  clearTimeout(timers[task.id]);
  const site = siteFor(task.site);
  const name = site?.name || task.site;
  const resuming = task.status === 'needs-you';
  const steps = resuming
    ? ['Picked up where it left off']
    : [`Opened ${site?.domain || task.site} in your browser`, `Checked you're logged in`, 'Filled in the approved post',
       ...(task.cost?.amount ? [`Paid the $${task.cost.amount} fee you approved`] : [])];
  const askPhone = task.site === 'craigslist' && !resuming;
  let i = 0;
  const tick = () => {
    if (i < steps.length) {
      dispatch({ type: 'agentStep', id: task.id, step: [clock(), steps[i++]] });
      timers[task.id] = setTimeout(tick, 1400);
    } else if (askPhone) {
      dispatch({ type: 'agentTask', id: task.id, changes: { status: 'needs-you', needsYou: `${name} sent a code to your phone. Type it into the ${name} window, then press Continue here.` } });
    } else {
      dispatch({ type: 'agentStep', id: task.id, step: [clock(), `Posted and checked it's live`] });
      dispatch({ type: 'agentTask', id: task.id, changes: { status: 'done', needsYou: null, proof: { url: `https://${site?.domain || 'example.com'}/[your-post]`, shot: true } } });
    }
  };
  dispatch({ type: 'agentTask', id: task.id, changes: { status: 'running', needsYou: null } });
  timers[task.id] = setTimeout(tick, 800);
}
const stopTimers = () => Object.values(timers).forEach(clearTimeout);

let nextId = 1;
const newId = (p) => `${p}${Date.now().toString(36)}${nextId++}`;

// If a member has nothing in progress, their first queued task becomes active.
function promote(tasks, memberId) {
  if (tasks.some((t) => t.memberId === memberId && t.status === 'active')) return tasks;
  const i = tasks.findIndex((t) => t.memberId === memberId && t.status === 'queued');
  if (i < 0) return tasks;
  return tasks.map((t, j) => (j === i ? { ...t, status: 'active', progress: 0 } : t));
}

function tasksReducer(tasks, action) {
  const task = tasks.find((t) => t.id === action.id);
  switch (action.type) {
    case 'addTasks': {
      let next = [...tasks, ...action.tasks];
      new Set(action.tasks.map((t) => t.memberId)).forEach((m) => { next = promote(next, m); });
      return next;
    }
    case 'completeTask':
      if (!task) return tasks;
      return promote(tasks.map((t) => (t.id === action.id ? { ...t, status: 'done', progress: 100 } : t)), task.memberId);
    case 'removeTask':
      if (!task) return tasks;
      return promote(tasks.filter((t) => t.id !== action.id), task.memberId);
    case 'reassignTask': {
      if (!task || task.memberId === action.memberId) return tasks;
      // Move to the end of the new person's queue
      const moved = { ...task, memberId: action.memberId, status: 'queued', progress: undefined };
      const next = [...tasks.filter((t) => t.id !== action.id), moved];
      return promote(promote(next, task.memberId), action.memberId);
    }
    case 'moveTask': {
      // Swap with the neighbouring queued task of the same member
      if (!task || task.status !== 'queued') return tasks;
      const idx = tasks.map((t, i) => [t, i]).filter(([t]) => t.memberId === task.memberId && t.status === 'queued').map(([, i]) => i);
      const pos = idx.indexOf(tasks.indexOf(task));
      const other = idx[pos + action.dir];
      if (other == null) return tasks;
      const next = [...tasks];
      [next[idx[pos]], next[other]] = [next[other], next[idx[pos]]];
      return next;
    }
    case 'startTask': {
      // "Do this now": the current active task goes back to the top of the queue
      if (!task || task.status !== 'queued') return tasks;
      const current = tasks.find((t) => t.memberId === task.memberId && t.status === 'active');
      const rest = tasks.filter((t) => t.id !== task.id && t.id !== current?.id);
      const firstQueued = rest.findIndex((t) => t.memberId === task.memberId && t.status === 'queued');
      const started = { ...task, status: 'active', progress: 0 };
      if (!current) return [...rest, started];
      const back = { ...current, status: 'queued' };
      if (firstQueued < 0) return [...rest, started, back];
      return [...rest.slice(0, firstQueued), back, ...rest.slice(firstQueued), started];
    }
    default:
      return tasks;
  }
}

function reducer(state, action) {
  switch (action.type) {
    case 'onboardingUpdate':
      return { ...state, onboarding: { ...state.onboarding, ...action.changes } };
    case 'pendingOnboarding':
      return { ...state, pendingOnboarding: action.value };
    case 'decide':
      return { ...state, approvals: state.approvals.filter((a) => a.id !== action.id) };
    case 'memberStatus':
      return { ...state, team: state.team.map((m) => (m.id === action.id ? { ...m, status: action.status } : m)) };
    case 'pauseAll':
      return { ...state, pausedAll: action.paused };
    case 'location':
      return { ...state, location: action.id };
    case 'duties':
      return { ...state, duties: { ...state.duties, [action.memberId]: action.duties } };
    case 'post':
      return { ...state, posted: { ...state.posted, [action.channel]: [...(state.posted[action.channel] || []), action.text] } };
    case 'app':
      return { ...state, apps: { ...state.apps, [action.id]: action.connected } };
    case 'addTasks': case 'completeTask': case 'removeTask': case 'reassignTask': case 'moveTask': case 'startTask':
      return { ...state, tasks: tasksReducer(state.tasks, action) };
    case 'user':
      return action.user || !LIVE ? { ...state, user: action.user } : { ...state, user: null, mailboxes: [], emails: [], agentTasks: [] };
    case 'liveData':
      return { ...state, ...action.data };
    case 'social': {
      const social = { ...state.social };
      if (action.account) social[action.id] = { ...social[action.id], ...action.account };
      else delete social[action.id];
      return { ...state, social };
    }
    case 'mailboxAdd':
      return { ...state, mailboxes: [...state.mailboxes, action.mailbox] };
    case 'mailboxUpdate':
      return { ...state, mailboxes: state.mailboxes.map((m) => (m.id === action.id ? { ...m, ...action.changes } : m)) };
    case 'mailboxRemove':
      return { ...state, mailboxes: state.mailboxes.filter((m) => m.id !== action.id), emails: state.emails.filter((e) => e.mailbox !== action.id) };
    case 'emailUpdate':
      return { ...state, emails: state.emails.map((e) => (e.id === action.id ? { ...e, ...action.changes } : e)) };
    case 'adAccount': {
      const adAccounts = { ...state.adAccounts };
      if (action.account) adAccounts[action.id] = { ...adAccounts[action.id], ...action.account };
      else delete adAccounts[action.id];
      const campaigns = action.account ? state.campaigns : state.campaigns.filter((c) => c.platform !== action.id);
      return { ...state, adAccounts, campaigns };
    }
    case 'campaignStatus':
      return { ...state, campaigns: state.campaigns.map((c) => (action.id === '*' || c.id === action.id ? { ...c, status: action.status } : c)) };
    case 'jobAdd':
      return { ...state, jobs: [action.job, ...state.jobs] };
    case 'jobUpdate':
      return { ...state, jobs: state.jobs.map((j) => (j.id === action.id ? { ...j, ...action.changes } : j)) };
    case 'candidateUpdate':
      return { ...state, candidates: state.candidates.map((c) => (c.id === action.id ? { ...c, ...action.changes } : c)) };
    case 'hiringApp': {
      const hiringApps = { ...state.hiringApps };
      if (action.account) hiringApps[action.id] = action.account; else delete hiringApps[action.id];
      return { ...state, hiringApps };
    }
    case 'hiringSettings':
      return { ...state, hiringSettings: action.settings };
    case 'agent':
      return { ...state, agent: { ...state.agent, ...action.changes } };
    case 'agentSite':
      return { ...state, agentSites: { ...state.agentSites, [action.id]: { ...state.agentSites[action.id], ...action.changes } } };
    case 'agentLimits':
      return { ...state, agentLimits: { ...state.agentLimits, ...action.changes } };
    case 'agentTaskAdd':
      return { ...state, agentTasks: [action.task, ...state.agentTasks] };
    case 'agentTask':
      return { ...state, agentTasks: state.agentTasks.map((t) => (t.id === action.id ? { ...t, ...action.changes } : t)) };
    case 'agentStep':
      return { ...state, agentTasks: state.agentTasks.map((t) => (t.id === action.id ? { ...t, steps: [...t.steps, action.step] } : t)) };
    case 'agentStopAll':
      return { ...state, agentTasks: state.agentTasks.map((t) => (['running', 'queued', 'needs-you'].includes(t.status) ? { ...t, status: 'stopped', needsYou: null } : t)) };
    case 'cardAdd':
      return { ...state, paymentMethods: [...state.paymentMethods.map((c) => (action.card.isDefault ? { ...c, isDefault: false } : c)), action.card] };
    case 'cardRemove': {
      const left = state.paymentMethods.filter((c) => c.id !== action.id);
      if (left.length && !left.some((c) => c.isDefault)) left[0] = { ...left[0], isDefault: true };
      // Anything that was paid by the removed card is no longer allowed to spend until you pick another card
      return { ...state, paymentMethods: left, spendRules: state.spendRules.map((r) => (r.card === action.id ? { ...r, card: null } : r)) };
    }
    case 'cardDefault':
      return { ...state, paymentMethods: state.paymentMethods.map((c) => ({ ...c, isDefault: c.id === action.id })) };
    case 'spendRule':
      return { ...state, spendRules: state.spendRules.map((r) => (r.id === action.id ? { ...r, ...action.changes } : r)) };
    case 'managerPost':
      return { ...state, managerChat: [...state.managerChat, action.entry] };
    case 'managerUpdate':
      return { ...state, managerChat: state.managerChat.map((m, i) => (i === action.index ? { ...m, ...action.changes } : m)) };
    case 'roleCreate':
      return { ...state, customRoles: [...state.customRoles, action.role], team: [...state.team, action.member], tasks: [...state.tasks, ...action.tasks] };
    case 'listingAdd':
      return { ...state, listings: [action.listing, ...state.listings] };
    case 'listingUpdate':
      return { ...state, listings: state.listings.map((l) => (l.id === action.id ? { ...l, ...action.changes } : l)) };
    case 'groceries':
      return { ...state, groceryList: typeof action.list === 'function' ? action.list(state.groceryList) : action.list };
    case 'groceriesLoaded':
      return { ...state, groceryList: action.list, groceryError: null };
    case 'groceryError':
      return { ...state, groceryError: action.error };
    case 'studio':
      return { ...state, studio: { ...state.studio, ...(typeof action.changes === 'function' ? action.changes(state.studio) : action.changes) } };
    case 'editorImage':
      return { ...state, editorImage: action.image };
    case 'listingsLoaded':
      return { ...state, listings: action.listings, listingsError: null };
    case 'listingsError':
      return { ...state, listingsError: action.error };
    case 'listingRemove':
      return { ...state, listings: state.listings.filter((l) => l.id !== action.id) };
    case 'defaultActions':
      return { ...state, defaultActions: action.list };
    default:
      return state;
  }
}

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const refresh = () => (LIVE ? loadLive(dispatch).catch(console.error) : Promise.resolve());

  // Live mode: load real data after sign-in and keep it fresh (new email, task progress).
  useEffect(() => {
    if (!LIVE || !state.user) return undefined;
    refresh();
    const t = setInterval(refresh, 6000);
    return () => clearInterval(t);
  }, [state.user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live mode: Theo's products (with photos) are saved on the server. Loaded once after sign-in;
  // after that, any product that changes here is saved, and any removed here is deleted there.
  const syncedListings = useRef(null);
  useEffect(() => {
    syncedListings.current = null;
    if (!LIVE || !state.user) return;
    api.getListings().then((list) => {
      syncedListings.current = new Map(list.map((l) => [l.id, l]));
      dispatch({ type: 'listingsLoaded', listings: list });
    }).catch((e) => dispatch({ type: 'listingsError', error: `Couldn't load your products: ${e.message}` }));
  }, [state.user]);
  useEffect(() => {
    const prev = syncedListings.current;
    if (!LIVE || !prev) return;
    const next = new Map(state.listings.map((l) => [l.id, l]));
    const fail = (e) => dispatch({ type: 'listingsError', error: `Couldn't save a product: ${e.message}` });
    for (const [id, l] of next) if (prev.get(id) !== l) api.saveListing(l).catch(fail);
    for (const id of prev.keys()) if (!next.has(id)) api.deleteListing(id).catch(fail);
    syncedListings.current = next;
  }, [state.listings]);

  // Live mode: Maya's grocery list is loaded once after sign-in, then saved (whole list) a moment after each change.
  const groceriesReady = useRef(false);
  useEffect(() => {
    groceriesReady.current = false;
    if (!LIVE || !state.user) return;
    api.getGroceryList().then((list) => { dispatch({ type: 'groceriesLoaded', list }); setTimeout(() => { groceriesReady.current = true; }, 0); })
      .catch((e) => dispatch({ type: 'groceryError', error: `Couldn't load the grocery list: ${e.message}` }));
  }, [state.user]);
  useEffect(() => {
    if (!LIVE || !groceriesReady.current) return undefined;
    const t = setTimeout(() => api.saveGroceryList(state.groceryList).catch((e) => dispatch({ type: 'groceryError', error: `Couldn't save the grocery list: ${e.message}` })), 600);
    return () => clearTimeout(t);
  }, [state.groceryList]);

  // The server ended the session (expired / signed out elsewhere): back to the sign-in screen.
  useEffect(() => {
    const onExpired = () => { api.setToken(null); saveSession(null); dispatch({ type: 'user', user: null }); };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const stateRef = useRef(state);
  stateRef.current = state;
  const actions = useMemo(() => ({
    decide(id, decision) { dispatch({ type: 'decide', id }); api.decideApproval(id, decision).catch(console.error); },
    setMemberStatus(id, status) { dispatch({ type: 'memberStatus', id, status }); api.setMemberStatus(id, status).catch(console.error); },
    setPauseAll(paused) {
      dispatch({ type: 'pauseAll', paused }); api.setPauseAll(paused).catch(console.error);
      // Pausing the whole team also stops the browser agent mid-task
      if (paused) { stopTimers(); dispatch({ type: 'agentStopAll' }); api.stopAllAgentTasks().catch(console.error); }
    },
    setLocation(id) { dispatch({ type: 'location', id }); },
    setDuties(memberId, duties) { dispatch({ type: 'duties', memberId, duties }); api.saveDuties(memberId, duties).catch(console.error); },
    post(channel, text) { dispatch({ type: 'post', channel, text }); api.postMessage(channel, text).catch(console.error); },
    setApp(id, connected) { dispatch({ type: 'app', id, connected }); api.setAppConnected(id, connected).catch(console.error); },

    // Task queue. items: [{ memberId, title, source }]
    addTasks(items) {
      const tasks = items.map((t) => ({ id: newId('t'), status: 'queued', source: 'you', ...t }));
      dispatch({ type: 'addTasks', tasks });
      api.addTasks(tasks).catch(console.error);
    },
    completeTask(id) { dispatch({ type: 'completeTask', id }); api.updateTask(id, { status: 'done' }).catch(console.error); },
    removeTask(id) { dispatch({ type: 'removeTask', id }); api.deleteTask(id).catch(console.error); },
    reassignTask(id, memberId) { dispatch({ type: 'reassignTask', id, memberId }); api.updateTask(id, { memberId }).catch(console.error); },
    moveTask(id, dir) { dispatch({ type: 'moveTask', id, dir }); api.updateTask(id, { move: dir }).catch(console.error); },
    startTask(id) { dispatch({ type: 'startTask', id }); api.updateTask(id, { status: 'active' }).catch(console.error); },
    // Sign in / out. session: { user, token } from api.login / api.signup
    signIn(session, remember = true) { api.setToken(session.token); saveSession(session, remember); dispatch({ type: 'user', user: session.user }); },
    signOut() { api.logout().catch(console.error); api.setToken(null); saveSession(null); dispatch({ type: 'user', user: null }); },

    // Social media accounts
    connectSocial(id, account) { dispatch({ type: 'social', id, account }); },
    updateSocial(id, changes) { dispatch({ type: 'social', id, account: changes }); api.updateSocialAccount(id, changes).catch(console.error); },
    disconnectSocial(id) { dispatch({ type: 'social', id, account: null }); api.disconnectSocial(id).catch(console.error); },

    // Business email
    addMailbox(mailbox) { const m = { id: newId('mb'), ...mailbox }; dispatch({ type: 'mailboxAdd', mailbox: m }); return m; },
    updateMailbox(id, changes) { dispatch({ type: 'mailboxUpdate', id, changes }); api.updateMailbox(id, changes).catch(console.error); },
    removeMailbox(id) { dispatch({ type: 'mailboxRemove', id }); api.removeMailbox(id).catch(console.error); },
    // Returns a promise: in live mode the page waits for the real send and shows any error.
    async sendEmailDraft(id, text, confirmedRisky = false) {
      if (LIVE) { await api.sendEmailDraft(id, text, confirmedRisky); await refresh(); return; }
      dispatch({ type: 'emailUpdate', id, changes: { status: 'replied', reply: text, draft: undefined } });
    },
    async checkEmailNow() { const r = await api.syncEmailNow(); await refresh(); return r; },
    refreshLive: () => refresh(),
    discardEmailDraft(id) { dispatch({ type: 'emailUpdate', id, changes: { status: 'handed-off', draft: undefined, note: 'Draft discarded. Over to you.' } }); api.discardEmailDraft(id).catch(console.error); },

    // Paid ads
    connectAds(id, account) { dispatch({ type: 'adAccount', id, account }); },
    updateAds(id, changes) { dispatch({ type: 'adAccount', id, account: changes }); api.updateAdAccount(id, changes).catch(console.error); },
    disconnectAds(id) { dispatch({ type: 'adAccount', id, account: null }); api.disconnectAds(id).catch(console.error); },
    setCampaignStatus(id, status) { dispatch({ type: 'campaignStatus', id, status }); api.setCampaignStatus(id, status).catch(console.error); },
    pauseAllAds() { dispatch({ type: 'campaignStatus', id: '*', status: 'paused' }); api.pauseAllAds().catch(console.error); },

    // Hiring real people
    addJob(job) { const j = { id: newId('j'), ...job }; dispatch({ type: 'jobAdd', job: j }); if (j.status === 'open') api.createJob(j).catch(console.error); return j; },
    updateJob(id, changes) { dispatch({ type: 'jobUpdate', id, changes }); api.updateJob(id, changes).catch(console.error); },
    moveCandidate(id, changes) { dispatch({ type: 'candidateUpdate', id, changes }); api.updateCandidate(id, changes).catch(console.error); },
    inviteCandidate(id) { dispatch({ type: 'candidateUpdate', id, changes: { stage: 'prime', invited: 'Sent 3 interview times, waiting for a reply' } }); api.inviteToInterview(id).catch(console.error); },
    declineCandidate(id, sendNote) { dispatch({ type: 'candidateUpdate', id, changes: { stage: 'declined' } }); api.declineCandidate(id, sendNote).catch(console.error); },
    connectHiringApp(id, account) { dispatch({ type: 'hiringApp', id, account }); },
    disconnectHiringApp(id) { dispatch({ type: 'hiringApp', id, account: null }); api.disconnectHiringApp(id).catch(console.error); },
    setHiringSettings(settings) { dispatch({ type: 'hiringSettings', settings }); api.saveHiringSettings(settings).catch(console.error); },

    // Browser agent
    setAgent(changes) { dispatch({ type: 'agent', changes }); if ('paused' in changes) api.updateAgent({ paused: changes.paused }).catch(console.error); },
    setAgentSite(id, changes) {
      dispatch({ type: 'agentSite', id, changes });
      if ('allowed' in changes) api.setAgentSite(id, { allowed: changes.allowed, riskAccepted: !!changes.riskAccepted }).catch(console.error);
    },
    setAgentLimits(changes) { dispatch({ type: 'agentLimits', changes }); api.updateAgent({ limits: changes }).catch(console.error); },
    // task: { site, kind, title, content, cost? }. approved = the person just approved this exact content.
    addAgentTask(task, approved = false) {
      // Enforce the per-account capability toggles from Sign-ins: don't run a blocked action.
      const block = approved ? agentBlockedBy(task.site) : null;
      const needsYou = block ? `${block.capability} is turned off for ${block.name}. Turn it back on in Sign-ins to let the agent do this.` : undefined;
      const t = { id: newId('at'), created: `Today ${clock()}`, steps: [], status: approved && !block ? 'queued' : 'approval', needsYou, ...task };
      if (LIVE) { api.createAgentTask({ ...t, approved: approved && !block }).then(refresh).catch(console.error); return t; }
      dispatch({ type: 'agentTaskAdd', task: t });
      api.createAgentTask({ ...t, approved: approved && !block }).catch(console.error);
      if (approved && !block && api.usingMockData) simulateAgentTask(dispatch, t);
      return t;
    },
    approveAgentTask(task, maxCost) {
      const block = agentBlockedBy(task.site);
      if (block) {
        dispatch({ type: 'agentTask', id: task.id, changes: { status: 'approval', needsYou: `${block.capability} is turned off for ${block.name}. Turn it back on in Sign-ins to let the agent do this.` } });
        return;
      }
      const cost = task.cost ? { ...task.cost, approved: true, amount: maxCost ?? task.cost.amount } : undefined;
      dispatch({ type: 'agentTask', id: task.id, changes: { status: 'queued', cost, needsYou: null } });
      api.approveAgentTask(task.id, maxCost).then(refresh).catch((e) => { console.error(e); refresh(); });
      if (api.usingMockData) simulateAgentTask(dispatch, { ...task, cost, status: 'queued' });
    },
    continueAgentTask(task) {
      api.continueAgentTask(task.id).catch(console.error);
      if (api.usingMockData) simulateAgentTask(dispatch, task);
      else dispatch({ type: 'agentTask', id: task.id, changes: { status: 'running', needsYou: null } });
    },
    stopAgentTask(id) { clearTimeout(timers[id]); dispatch({ type: 'agentTask', id, changes: { status: 'stopped', needsYou: null } }); api.stopAgentTask(id).then(refresh).catch(console.error); },
    // Live: preview GUI-Owl's steps, then run exactly those (see server/owl.js)
    previewComputerTask: (command) => api.previewComputerTask(command),
    async runComputerTask(previewId) { await api.runComputerTask(previewId); await refresh(); },
    retryAgentTask(task) {
      dispatch({ type: 'agentTask', id: task.id, changes: { steps: [], proof: null, status: 'queued' } });
      api.approveAgentTask(task.id, task.cost?.amount).catch(console.error);
      if (api.usingMockData) simulateAgentTask(dispatch, { ...task, steps: [], status: 'queued' });
    },
    stopAllAgentTasks() { stopTimers(); dispatch({ type: 'agentStopAll' }); api.stopAllAgentTasks().catch(console.error); },

    // Payment methods. addSampleCard is sample mode only: a real card goes through the processor's secure form.
    addSampleCard(card) { const c = { id: newId('pm'), ...card }; dispatch({ type: 'cardAdd', card: c }); return c; },
    removeCard(id) { dispatch({ type: 'cardRemove', id }); api.removePaymentMethod(id).catch(console.error); },
    setDefaultCard(id) { dispatch({ type: 'cardDefault', id }); api.setDefaultPaymentMethod(id).catch(console.error); },
    updateSpendRule(id, changes) { dispatch({ type: 'spendRule', id, changes }); },

    // Morgan (AI Business Manager)
    managerPost(entry) { dispatch({ type: 'managerPost', entry: { at: clock(), ...entry } }); },
    managerUpdate(index, changes) { dispatch({ type: 'managerUpdate', index, changes }); },
    // A role you described: adds it, hires its employee, and gives them a first "get set up" task.
    createRole(role, member) {
      const tasks = [{ id: newId('t'), memberId: member.id, title: role.sites.length ? `Get set up: sign in to ${role.siteNames.join(', ')}` : 'Get set up: read the role description', status: 'queued', source: 'role' }];
      dispatch({ type: 'roleCreate', role, member, tasks });
      api.createRole?.({ role, member }).catch(() => {});
    },

    // Open an image in Remy's Image editor (from his Studio chat)
    // Maya's grocery list. items: [{ name, qty? }]. Items already on the list (not crossed off) aren't added twice.
    addGroceries(items, addedBy = 'You') {
      const open = new Set(stateRef.current.groceryList.filter((i) => !i.done).map((i) => i.name.toLowerCase()));
      const fresh = items.filter((i) => i.name && !open.has(i.name.toLowerCase()) && open.add(i.name.toLowerCase()))
        .map((i) => ({ id: newId('g'), name: i.name, qty: i.qty || '', aisle: i.aisle || aisleOf(i.name), note: i.note || '', done: false, addedBy }));
      if (fresh.length) dispatch({ type: 'groceries', list: (list) => [...list, ...fresh.filter((f) => !list.some((i) => !i.done && i.name.toLowerCase() === f.name.toLowerCase()))] });
      return fresh;
    },
    updateGrocery(id, changes) { dispatch({ type: 'groceries', list: (list) => list.map((i) => (i.id === id ? { ...i, ...changes } : i)) }); },
    removeGroceries(match) { dispatch({ type: 'groceries', list: (list) => list.filter((i) => !match(i)) }); },
    setStudio(changes) { dispatch({ type: 'studio', changes }); },
    openInEditor(image) { dispatch({ type: 'editorImage', image }); },
    // Products Theo lists. With the backend they're saved on the server (see the effect above).
    addListing(listing) { const l = { id: newId('pl'), created: `Today ${clock()}`, status: 'draft', ...listing }; dispatch({ type: 'listingAdd', listing: l }); return l; },
    updateListing(id, changes) { dispatch({ type: 'listingUpdate', id, changes }); },
    removeListing(id) { dispatch({ type: 'listingRemove', id }); },

    setDefaultActions(list) { dispatch({ type: 'defaultActions', list }); api.saveDefaultActions(list).catch(console.error); },

    // Onboarding
    beginOnboarding() { dispatch({ type: 'pendingOnboarding', value: true }); },
    async completeOnboarding(changes) { dispatch({ type: 'onboardingUpdate', changes }); if (LIVE) await api.updateOnboarding(changes).catch(console.error); },
    async markOnboardingComplete() { dispatch({ type: 'onboardingUpdate', changes: { completed: true } }); dispatch({ type: 'pendingOnboarding', value: false }); if (LIVE) await api.completeOnboarding().catch(console.error); },
  }), []);

  return <StoreContext.Provider value={{ state, actions }}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}

// Helpers
export { newId };

// What a member is doing right now, taken from the task queue.
export function memberTasks(tasks, memberId) {
  const mine = tasks.filter((t) => t.memberId === memberId);
  return { active: mine.find((t) => t.status === 'active'), queued: mine.filter((t) => t.status === 'queued') };
}

export function nowLine(member, tasks, pausedAll) {
  if (pausedAll) return 'Paused (whole team)';
  const { active, queued } = memberTasks(tasks, member.id);
  const next = active || queued[0];
  if (member.status === 'paused') return next ? `Paused · next up: ${next.title}` : 'Paused';
  if (member.status === 'off') return next ? `Off hours · starts with: ${next.title}` : 'Off hours';
  if (active) return active.title;
  return 'Nothing in the queue right now';
}
/** Built-in roles plus the ones you created. */
export const allRoles = (state) => [...mock.ROLE_CATALOG, ...state.customRoles];
export const memberById = (team, id) => team.find((m) => m.id === id) || mock.HUMANS.find((h) => h.id === id);
