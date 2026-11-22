// CRM tools (HubSpot, Salesforce). Used by the SDR, Sales Manager Assistant and Account Manager.
// Nothing here is public, so none of it needs approval, except deleting, which isn't offered at all.
import { tool } from './define.js';
import { int, num, obj, oneOf, str, when } from './schema.js';

const EMAIL = { type: 'string', description: 'Email address', pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' };

export function crmTools(p, name, { deals = true, extra = [] } = {}) {
  const base = `/crm/${p}`;
  return [
    tool({
      name: `${p}_find_contact`,
      description: `Look up a person or company in ${name} by name, email or company.`,
      input: obj({ query: str('Name, email or company', { minLength: 2 }) }, ['query']),
      endpoint: `GET ${base}/contacts/search`,
      example: { query: 'Brightline Dental' },
    }),
    tool({
      name: `${p}_save_contact`,
      description: `Add a new contact to ${name}, or update one that exists (matched by email).`,
      input: obj({ email: EMAIL, name: str('Full name'), company: str('Company'), phone: str('Phone'), source: str('Where they came from, e.g. "webinar"') }, ['email']),
      endpoint: `POST ${base}/contacts`,
      example: { email: 'priya@example.com', name: 'Priya Natarajan', company: 'Brightline Dental', source: 'webinar' },
    }),
    tool({
      name: `${p}_log_activity`,
      description: `Record an email, call or meeting with a contact in ${name}, so the history stays complete.`,
      input: obj({ contact_id: str('The contact'), kind: oneOf(['email', 'call', 'meeting', 'note'], 'What happened'), summary: str('Short factual summary', { minLength: 3, maxLength: 2000 }), at: when('When it happened') }, ['contact_id', 'kind', 'summary']),
      endpoint: `POST ${base}/contacts/:contact_id/activities`,
      example: { contact_id: 'c_1', kind: 'email', summary: 'Sent webinar follow-up with pricing link.' },
    }),
    tool({
      name: `${p}_add_followup_task`,
      description: `Create a follow-up task in ${name} for a person on the team (or yourself) with a due date.`,
      input: obj({ contact_id: str('The contact'), task: str('What to do', { minLength: 3, maxLength: 300 }), due: when('Due'), owner: str('Who does it, e.g. "Jordan"') }, ['contact_id', 'task', 'due']),
      endpoint: `POST ${base}/contacts/:contact_id/tasks`,
      example: { contact_id: 'c_1', task: 'Send group pricing', due: '2026-11-13T09:00:00-05:00', owner: 'Jordan' },
    }),
    ...(deals ? [
      tool({
        name: `${p}_list_deals`,
        description: `List open deals in ${name} with stage, value and last activity. Use stalled_days to find deals going cold.`,
        input: obj({ stage: str('Only this stage'), stalled_days: int('Only deals with no activity for this many days', { minimum: 1, maximum: 365 }), owner: str('Only this owner') }),
        endpoint: `GET ${base}/deals`,
        example: { stalled_days: 7 },
      }),
      tool({
        name: `${p}_update_deal`,
        description: `Move a deal to a new stage or update its value/close date in ${name}. Never mark a deal won or lost without the owner telling you.`,
        input: obj({ deal_id: str('The deal'), stage: str('New stage'), value: num('Deal value in dollars', { minimum: 0 }), close_date: when('Expected close date'), reason: str('Why (saved in the audit log)') }, ['deal_id', 'reason']),
        endpoint: `POST ${base}/deals/:deal_id`,
        guard: (i) => (/\b(won|lost|closed)\b/i.test(i.stage || '') ? 'Only a person can mark a deal won or lost.' : null),
        example: { deal_id: 'd_1', stage: 'Proposal sent', reason: 'Proposal emailed today' },
      }),
    ] : []),
    ...extra,
  ];
}
