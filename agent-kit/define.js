// ============================================================================
//  How a platform folder describes its tools.
//
//  Every AI employee's tools are plain objects:
//    name         snake_case, unique within the role (what the model calls)
//    description  what it does and when to use it (the model reads this)
//    input        JSON Schema for the arguments (see schema.js)
//    via          'api'      → your backend calls the platform's API
//                 'browser'  → a task for the browser agent (docs/browser-agent.md)
//                 'internal' → handled by your own backend (careers page, calendar…)
//    endpoint     'METHOD /path/:param' on YOUR backend (api / internal tools)
//    publishes    true if it puts something in public or sends to a customer
//                 → goes to Approvals first when the owner has "ask me first" on
//    spends       true if it can cost money → always checked against the cap
//    guard(input, ctx)  optional: return a reason string to refuse before running
//    needsApproval(input, ctx)  optional: true = send to Approvals first (overrides the default)
//    example      a realistic input, used by the checker's practice run
// ============================================================================

import { validate } from './schema.js';

const NAME_RE = /^[a-z][a-z0-9_]{2,63}$/;

export function tool(def) {
  if (!NAME_RE.test(def.name || '')) throw new Error(`bad tool name "${def.name}"`);
  return { via: 'api', publishes: false, spends: false, ...def };
}

/**
 * A platform folder's export.
 *   id, name, role
 *   connect   ways to connect: 'oneClick' | 'keys' | 'browser' | 'hiringSoftware' | 'builtIn'
 *   status    'ready' | 'own-keys' | 'browser-only' | 'via-hiring-software' | 'waiting-approval'
 *   notes     anything the next developer must know (limits, policies)
 *   tools     list of tool()s
 */
export function platform(def) {
  return { connect: [], notes: [], tools: [], ...def };
}

/** Fill ':param' parts of an endpoint from the input; the rest becomes the body. */
export function buildRequest(endpoint, input = {}) {
  const [method, rawPath] = endpoint.split(' ');
  const body = { ...input };
  const path = rawPath.replace(/:([a-zA-Z_]+)/g, (_, k) => {
    const v = body[k];
    delete body[k];
    return encodeURIComponent(v ?? `:${k}`);
  });
  return { method, path, body: method === 'GET' || method === 'DELETE' ? undefined : body, query: method === 'GET' ? body : undefined };
}

/**
 * Run one tool. ctx provides:
 *   ctx.api(method, path, { body, query, dryRun })   → your backend
 *   ctx.browser({ site, kind, title, content, ... })  → creates a browser-agent task (needs approval)
 *   ctx.approval({ tool, platform, input })           → queues it in Approvals, returns { queued: true }
 *   ctx.settings  { askFirst, monthlyCap, spentThisMonth, ... } for this platform
 *   ctx.dryRun    true = don't publish or spend, just check it would work
 */
export async function runTool(plat, t, input, ctx) {
  const problems = validate(t.input, input);
  if (problems.length) return { ok: false, refused: 'bad input', problems };
  const why = t.guard?.(input, ctx);
  if (why) return { ok: false, refused: why };
  // Approval: a tool can decide for itself (needsApproval), otherwise anything that spends money
  // always asks, and anything public asks when the owner has "ask me first" on.
  const needs = t.needsApproval ? t.needsApproval(input, ctx) : t.spends || (t.publishes && !!ctx.settings?.askFirst);
  if (needs && !ctx.approved && !ctx.dryRun) {
    return { ok: true, ...(await ctx.approval({ tool: t.name, platform: plat.id, input })) };
  }
  if (t.run) return t.run(input, ctx);
  if (t.via === 'browser') {
    return ctx.browser({ site: t.site || plat.browserSite || plat.id, kind: t.kind || t.name, ...input, dryRun: ctx.dryRun });
  }
  const req = buildRequest(t.endpoint, input);
  return ctx.api(req.method, req.path, { body: req.body, query: req.query, dryRun: ctx.dryRun });
}
