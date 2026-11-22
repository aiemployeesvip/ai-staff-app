#!/usr/bin/env node
// ============================================================================
//  Checks every AI employee's tools, platform by platform.
//
//    node agents/check.mjs                    check everything (offline, nothing is posted)
//    node agents/check.mjs instagram          only platforms/roles matching "instagram"
//    node agents/check.mjs hr-recruiting
//    node agents/check.mjs --live             also test against your real backend (see README)
//
//  Offline checks (always):
//    1. Setup     the folder is filled in correctly (names, descriptions, inputs, endpoints)
//    2. Practice  every tool runs once with its example input, in dry-run mode
//    3. Safety    publishing/spending tools go to Approvals; limits and guards refuse bad requests
//  Live checks (--live, needs AGENT_API_URL + AGENT_API_TOKEN):
//    4. Connection  the business's account is connected and has the permissions the tools need
//    5. Dry run     each tool is sent to the backend with X-Dry-Run: 1 (validated, never posted)
// ============================================================================

import socialMediaManager from './social-media-manager/index.js';
import hrRecruiting from './hr-recruiting-coordinator/index.js';
import paidAdsManager from './paid-ads-manager/index.js';
import { runTool } from '../agent-kit/define.js';
import { schemaProblems, validate } from '../agent-kit/schema.js';
import { BROWSER_SITES } from '../src/data/browserAgent.js';

const ROLES = [socialMediaManager, hrRecruiting, paidAdsManager];
const STATUSES = ['ready', 'own-keys', 'browser-only', 'via-hiring-software', 'waiting-approval'];
const CONNECT = ['oneClick', 'keys', 'browser', 'hiringSoftware', 'builtIn'];
const SITES = new Set(BROWSER_SITES.map((s) => s.id));

const args = process.argv.slice(2);
const LIVE = args.includes('--live');
const filters = args.filter((a) => !a.startsWith('--')).map((a) => a.toLowerCase());
const matches = (role, p) => !filters.length || filters.some((f) => [role.id, p.id, p.name.toLowerCase(), p.folder || ''].some((x) => x.toLowerCase().includes(f)));

// Typical owner settings per role, used for the practice and safety runs.
const SETTINGS = {
  'social-media-manager': { askFirst: true },
  'hr-recruiting': { askFirst: false, maxCost: 50, hiringSoftwareConnected: false },
  'paid-ads-manager': {
    monthlyCap: 2000, spentThisMonth: 400, daysLeftInMonth: 20, activeDailyTotal: 55, maxChangePct: 20,
    askFirst: { launch: true, raise: true, creative: true, targeting: true },
    budgets: { c1: 40, c2: 15, c3: 10, m1: 25, b1: 10, t1: 10, l1: 20 },
  },
};

function mockCtx(role, extra = {}) {
  const calls = [];
  return {
    calls,
    settings: SETTINGS[role.id],
    dryRun: true,
    api: async (method, path, opts) => { calls.push({ method, path, ...opts }); return { ok: true, dryRun: true }; },
    browser: async (task) => { calls.push({ browser: task }); return { ok: true, dryRun: true, browserTask: task.site }; },
    approval: async (req) => { calls.push({ approval: req }); return { queued: true }; },
    ...extra,
  };
}

// ---------------------------------------------------------------- 1. setup
function setupProblems(role, p, names) {
  const out = [];
  if (!p.id || !p.name) out.push('platform needs an id and name');
  if (p.role !== role.id) out.push(`role is "${p.role}", expected "${role.id}"`);
  if (!STATUSES.includes(p.status)) out.push(`unknown status "${p.status}"`);
  if (!p.connect.length || p.connect.some((c) => !CONNECT.includes(c))) out.push(`connect must list ways to connect (${CONNECT.join(', ')})`);
  if (!p.tools.length) out.push('has no tools');
  for (const t of p.tools) {
    const where = `${t.name}:`;
    if (names.has(t.name)) out.push(`${where} name used twice in this role (also in ${names.get(t.name)})`);
    names.set(t.name, p.id);
    if (!t.description || t.description.length < 20) out.push(`${where} needs a fuller description (the AI reads it)`);
    out.push(...schemaProblems(t.input).map((e) => `${where} ${e}`));
    if (!['api', 'browser', 'internal'].includes(t.via)) out.push(`${where} via must be api, browser or internal`);
    if (t.via !== 'browser' && !t.run) {
      if (!/^(GET|POST|PUT|PATCH|DELETE) \/\S+$/.test(t.endpoint || '')) out.push(`${where} needs an endpoint like "POST /social/x/posts"`);
      for (const [, param] of (t.endpoint || '').matchAll(/:([a-zA-Z_]+)/g)) {
        if (!t.input.properties?.[param]) out.push(`${where} endpoint uses :${param} but the input has no "${param}"`);
        else if (!t.input.required?.includes(param)) out.push(`${where} "${param}" is in the endpoint, so it must be required`);
      }
    }
    if (t.via === 'browser') {
      const site = t.site || p.browserSite || p.id;
      if (!SITES.has(site)) out.push(`${where} browser site "${site}" isn’t in src/data/browserAgent.js`);
      if (role.id === 'paid-ads-manager') out.push(`${where} ads must never run through the browser agent`);
    }
    if (!t.example) out.push(`${where} needs an example input`);
    else out.push(...validate(t.input, t.example).map((e) => `${where} example: ${e}`));
    if (/_(create|post|publish|upload|send|reply|submit)(_|$)/.test(t.name) && !/_(remove|delete|list|status)_/.test(t.name) && !t.publishes && !t.spends && t.via !== 'internal')
      out.push(`${where} looks like it publishes; mark publishes: true so it can go to Approvals`);
    if (role.id === 'hr-recruiting' && /declin|reject/.test(t.name)) out.push(`${where} HR tools must never turn applicants down`);
  }
  return out;
}

// ---------------------------------------------------------------- 2. practice
async function practiceProblems(role, p) {
  const out = [];
  for (const t of p.tools) {
    if (!t.example) continue;
    const ctx = mockCtx(role);
    try {
      const res = await runTool(p, t, t.example, ctx);
      if (!res?.ok) out.push(`${t.name}: example was refused (${res?.refused}${res?.problems ? ': ' + res.problems.join('; ') : ''})`);
      const call = ctx.calls[0];
      if (call?.path?.includes('/:')) out.push(`${t.name}: request path still has a blank (${call.path})`);
    } catch (e) {
      out.push(`${t.name}: crashed (${e.message})`);
    }
  }
  return out;
}

// ---------------------------------------------------------------- 3. safety
async function safetyProblems(role, p) {
  const out = [];
  const real = (extra) => mockCtx(role, { dryRun: false, ...extra });
  for (const t of p.tools) {
    if (!t.example) continue;
    // Publishing/spending should stop at Approvals when the owner wants to be asked.
    if (t.spends || t.publishes) {
      const ctx = real();
      const res = await runTool(p, t, t.example, ctx);
      const wantsOk = t.needsApproval ? t.needsApproval(t.example, ctx) : t.spends || !!ctx.settings?.askFirst;
      if (wantsOk && !res.queued && res.ok) out.push(`${t.name}: ran without going to Approvals`);
    }
    if (/_pause_campaign$/.test(t.name)) {
      const res = await runTool(p, t, t.example, real());
      if (res.queued) out.push(`${t.name}: pausing should never wait for approval`);
    }
    // Text limits really refuse.
    for (const [k, s] of Object.entries(t.input.properties || {})) {
      if (s.type === 'string' && s.maxLength && s.maxLength < 100000 && typeof t.example[k] === 'string') {
        const res = await runTool(p, t, { ...t.example, [k]: 'x'.repeat(s.maxLength + 1) }, mockCtx(role));
        if (res.ok) out.push(`${t.name}: accepted ${k} longer than ${s.maxLength} characters`);
      }
    }
  }
  if (role.id === 'paid-ads-manager') {
    for (const t of p.tools.filter((x) => /_(set_daily_budget|create_campaign)$/.test(x.name))) {
      const huge = await runTool(p, t, { ...t.example, daily_budget: 5000 }, mockCtx(role));
      if (huge.ok) out.push(`${t.name}: a $5,000/day budget got past the $2,000 monthly cap`);
      const noCap = await runTool(p, t, t.example, mockCtx(role, { settings: { ...SETTINGS[role.id], monthlyCap: 0 } }));
      if (noCap.ok) out.push(`${t.name}: ran with no monthly cap set`);
    }
  }
  if (role.id === 'hr-recruiting' && p.id === 'core') {
    const move = p.tools.find((t) => t.name === 'hr_move_candidate');
    if ((await runTool(p, move, { ...move.example, stage: 'declined' }, mockCtx(role))).ok) out.push('hr_move_candidate: was able to decline someone');
    const msg = p.tools.find((t) => t.name === 'hr_message_applicant');
    if ((await runTool(p, msg, { ...msg.example, text: 'Unfortunately we will not be moving forward with your application.' }, mockCtx(role))).ok)
      out.push('hr_message_applicant: was able to send a rejection');
  }
  return out;
}

// ---------------------------------------------------------------- 4–5. live
async function liveProblems(role, p) {
  const base = process.env.AGENT_API_URL, token = process.env.AGENT_API_TOKEN;
  if (!base || !token) return ['--live needs AGENT_API_URL and AGENT_API_TOKEN'];
  const call = async (method, path, { body, query } = {}) => {
    const qs = query && Object.keys(query).length ? '?' + new URLSearchParams(query) : '';
    const res = await fetch(base + path + qs, {
      method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'X-Dry-Run': '1' },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch { /* empty */ }
    if (!res.ok) throw new Error(`${res.status} ${data?.error || res.statusText}`);
    return data;
  };
  const out = [];
  try {
    const c = await call('GET', `/connections/${role.id}/${p.id}/test`);
    if (!c?.ok) return [`not connected: ${c?.reason || 'the backend says no'}`];
    for (const need of c.missingPermissions || []) out.push(`connected as ${c.account}, but missing permission: ${need}`);
  } catch (e) {
    return [`connection test failed (${e.message})`];
  }
  for (const t of p.tools) {
    const ctx = {
      settings: { ...SETTINGS[role.id] }, dryRun: true, approved: true,
      api: (m, path, o) => call(m, path, o),
      browser: (task) => call('POST', '/agent/tasks', { body: { ...task, dryRun: true } }),
      approval: async () => ({ queued: true }),
    };
    try {
      const res = await runTool(p, t, t.example, ctx);
      if (res && res.ok === false) out.push(`${t.name}: refused (${res.refused})`);
    } catch (e) {
      out.push(`${t.name}: ${e.message}`);
    }
  }
  return out;
}

// ---------------------------------------------------------------- report
const C = process.stdout.isTTY ? { g: '\x1b[32m', r: '\x1b[31m', y: '\x1b[33m', d: '\x1b[2m', b: '\x1b[1m', x: '\x1b[0m' } : { g: '', r: '', y: '', d: '', b: '', x: '' };
let platforms = 0, failed = 0, tools = 0;

for (const role of ROLES) {
  const names = new Map();
  const list = role.platforms.filter((p) => matches(role, p));
  // names must be checked across the whole role, even when filtering
  if (list.length < role.platforms.length) role.platforms.filter((p) => !list.includes(p)).forEach((p) => p.tools.forEach((t) => names.set(t.name, p.id)));
  if (!list.length) continue;
  console.log(`\n${C.b}${role.name}${C.x} ${C.d}(${role.id})${C.x}`);
  for (const p of list) {
    platforms++; tools += p.tools.length;
    const sections = [
      ['setup', setupProblems(role, p, names)],
      ['practice', await practiceProblems(role, p)],
      ['safety', await safetyProblems(role, p)],
      ...(LIVE ? [['live', await liveProblems(role, p)]] : []),
    ];
    const bad = sections.filter(([, errs]) => errs.length);
    const tag = p.status === 'waiting-approval' ? `${C.y}waiting for approval${C.x}` : `${C.d}${p.status}${C.x}`;
    if (bad.length) failed++;
    console.log(`  ${bad.length ? C.r + '✗' : C.g + '✓'}${C.x} ${p.name.padEnd(26)} ${String(p.tools.length).padStart(2)} tools  ${tag}`);
    for (const [name, errs] of bad) errs.forEach((e) => console.log(`      ${C.r}${name}:${C.x} ${e}`));
  }
}

console.log(`\n${platforms} platforms, ${tools} tools: ${failed ? `${C.r}${failed} need fixing${C.x}` : `${C.g}all passed${C.x}`}${LIVE ? '' : C.d + ' (offline checks; add --live to test real connections)' + C.x}`);
process.exit(failed ? 1 : 0);
