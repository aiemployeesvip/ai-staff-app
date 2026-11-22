// How Morgan (AI Business Manager) decides who does what, without an AI model.
// With the live server, Bonsai does this instead (server/index.js → /manager/route); this is the fallback.
import { TASK_KEYWORDS } from './mockData.js';

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const STOP = new Set(['about', 'their', 'there', 'these', 'those', 'which', 'would', 'could', 'should', 'every', 'other', 'things', 'thing', 'people', 'your', 'with', 'from', 'that', 'this', 'when', 'what', 'will', 'into', 'and', 'the', 'for']);

/** "what's everyone doing?" and similar */
export const isStatusQuestion = (text) =>
  /\bwhat('?s| is| are) (every(one|body)|the team|you all|y'?all) (doing|up to|working on)\b|\b(team|everyone|everybody)('s)? (status|update)\b|\b(status|update) (on|from|for) (the team|everyone|everybody)\b|\bhow('?s| is| are) (every(one|body)|the team) doing\b|^\s*(status|update me|any updates)\??\s*$/i.test(text);

// Words that start a new request ("…tomorrow and SEND invoice reminders")
const VERBS = 'send|post|book|update|find|check|reply|answer|call|email|text|schedule|add|create|make|order|reorder|pay|raise|lower|pause|stop|start|hire|write|fix|remind|set|get|move|cancel|review|prepare|draft|share|run|buy|upload|publish|clean|confirm|follow|research|watch|track|categorize|invoice|look|ask|tell|plan|change|remove|delete|put|compare|research|search|edit';

/** Split one message into separate requests. */
export function splitRequests(text) {
  return String(text)
    .split(new RegExp(`\\n|;|(?<=[.!?])\\s+(?=[A-Z])|\\s+and also\\s+|\\s+also,?\\s+(?=[a-z])|\\s+then\\s+|,?\\s+and\\s+(?=(?:${VERBS})\\b)|,\\s+(?=(?:${VERBS})\\b)`, 'i'))
    .map((s) => (s || '').replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter((s) => s.replace(/[^a-z]/gi, '').length > 3);
}

/** Pull a time out of a request: "Thursday at 10am" → "Thu 10 AM", "every Monday" → "every Mon". */
export function whenOf(text) {
  const t = text.toLowerCase();
  const every = t.match(/\bevery\s+(day|weekday|week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
  const daily = /\b(daily|each day)\b/.test(t);
  const day = t.match(/\b(today|tonight|tomorrow|next week|this week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
  const time = t.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/) || t.match(/\bat\s+(\d{1,2})(?::(\d{2}))\b/);
  const cap = (d) => (DAYS.includes(d) ? d[0].toUpperCase() + d.slice(1, 3) : d);
  const parts = [];
  if (every) parts.push(`every ${cap(every[1])}`);
  else if (daily) parts.push('every day');
  else if (day) parts.push(cap(day[1]));
  if (time) parts.push(`${Number(time[1])}${time[2] ? ':' + time[2] : ''}${time[3] ? ' ' + time[3].toUpperCase() : ''}`);
  return parts.join(' ') || null;
}

/** Clean a request into a task title (drops "can you", the time, and @names). */
export function taskTitle(text) {
  let s = String(text)
    .replace(/@\w+/g, '')
    .replace(/^\s*(please|pls|hey morgan,?|morgan,?|can you|could you|i need (you )?to|i need|we need to|have (someone|somebody)|get (someone|somebody) to|make sure|let'?s)\s+/i, '')
    .replace(/\s*\b(every\s+\w+|daily|each day|today|tonight|tomorrow|next week|this week|(on\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/gi, '')
    .replace(/\s*\b(at\s+)?\d{1,2}(:\d{2})?\s*(am|pm)\b/gi, '')
    .replace(/\s+/g, ' ').replace(/[\s.,!?]+$/, '').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : String(text).trim();
}

const words = (s) => String(s).toLowerCase().match(/[a-z][a-z'-]{3,}/g)?.filter((w) => !STOP.has(w)) || [];

/** Keywords for a team member: their built-in keywords count double; words from their role name and
 *  duties count once (that's what covers roles you create yourself). Phrases count a bit more. */
function scoreFor(member, roles, lower) {
  const role = roles.find((r) => r.id === member.roleId);
  // Match at the start of a word, so "ads" doesn't match "le-ads" (plurals like "invoices" still match "invoice")
  const hit = (k) => new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(lower);
  // A keyword is a word (2 points), a phrase (3), or [word, points] for words that clearly mean one job ("plumber")
  const builtIn = (TASK_KEYWORDS[member.id] || []).reduce((n, e) => {
    const [k, w] = Array.isArray(e) ? e : [e, e.includes(' ') ? 3 : 2];
    return n + (hit(k) ? w : 0);
  }, 0);
  // Roles you created have no built-in keywords, so their own words count as much as built-in ones
  const weight = role?.custom ? 2 : 1;
  const fromRole = [...new Set(words(`${member.role} ${(role?.duties || []).join(' ')}`))].reduce((n, k) => n + (hit(k) ? weight : 0), 0);
  return builtIn + fromRole;
}

/**
 * Decide who should do each part of a request.
 * → { assignments: [{ memberId, title, when }], unsure: [text] }
 * Morgan never assigns work to himself; parts nobody matches come back as "unsure".
 */
export function routeRequest(text, team, roles) {
  const candidates = team.filter((m) => m.roleId !== 'manager');
  const assignments = [], unsure = [];
  for (const part of splitRequests(text)) {
    const lower = part.toLowerCase();
    let pick = candidates.find((m) => lower.includes('@' + m.name.toLowerCase()) || new RegExp(`\\b${m.name}\\b`, 'i').test(part));
    if (!pick) {
      let best = 0;
      for (const m of candidates) {
        const score = scoreFor(m, roles, lower);
        if (score > best) { best = score; pick = m; }
      }
    }
    if (pick) assignments.push({ memberId: pick.id, title: taskTitle(part), when: whenOf(part) });
    else unsure.push(part);
  }
  return { assignments, unsure };
}
