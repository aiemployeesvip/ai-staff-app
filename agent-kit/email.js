// Email tools. The inbox tools match the REAL endpoints in server/index.js (status "live"):
// Bonsai drafts replies, and sending always needs a person's OK.
// ctx.settings: { doNotContact: ['a@b.com'], dailyLimit, sentToday }
import { tool } from './define.js';
import { list, obj, oneOf, str } from './schema.js';

const EMAIL = { type: 'string', description: 'Email address', pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' };
const blanks = (t) => (/\[[^\]]+\]/.test(t || '') ? 'Fill in the [square-bracket] parts first.' : null);

/** Tools for working an inbox that's connected on the Email page. */
export function inboxTools(p, name) {
  return [
    tool({
      name: `${p}_list_emails`,
      description: `List recent emails in the connected ${name} inbox with their status (draft waiting, done, no reply needed, handed to a person) and Bonsai’s one-line summary.`,
      input: obj({ status: oneOf(['needs-you', 'drafting', 'replied', 'handed-off', 'no-reply'], 'Only this status') }),
      endpoint: 'GET /email/threads',
      example: { status: 'needs-you' },
    }),
    tool({
      name: `${p}_check_now`,
      description: `Check the ${name} inbox for new email right now (normally every minute).`,
      input: obj({}),
      endpoint: 'POST /email/sync',
      example: {},
    }),
    tool({
      name: `${p}_send_reply`,
      description: `Send the reply to an email, in the same thread. It always waits for a person to approve it, and is refused while it still has [blanks].`,
      input: obj({ thread_id: str('The email (from list_emails)'), text: str('The reply, signature included', { minLength: 1, maxLength: 10000 }) }, ['thread_id', 'text']),
      endpoint: 'POST /email/threads/:thread_id/send', publishes: true,
      needsApproval: () => true,
      guard: (i) => blanks(i.text),
      example: { thread_id: 'e_1', text: 'Hi Priya,\n\nThanks for reaching out! A team of 12 is $40 per person per month.\n\nThe team at Test Dental' },
    }),
    tool({
      name: `${p}_hand_to_person`,
      description: `Give an email back to a person instead of replying (complaints, legal, anything sensitive or unclear). Discards any draft.`,
      input: obj({ thread_id: str('The email') }, ['thread_id']),
      endpoint: 'DELETE /email/threads/:thread_id/draft',
      example: { thread_id: 'e_1' },
    }),
  ];
}

/** Writing NEW emails to people (outreach, check-ins). Checks do-not-contact and the daily limit. */
export function newEmailTool(p, name, purpose) {
  return tool({
    name: `${p}_send_new_email`,
    description: `Send a new email from the ${name} mailbox (${purpose}). Never emails anyone on the do-not-contact list or past the daily limit.`,
    input: obj({ to: EMAIL, subject: str('Subject', { minLength: 2, maxLength: 150 }), text: str('The email', { minLength: 10, maxLength: 5000 }), cc: list(EMAIL, 'Copy these people', { maxItems: 5 }) }, ['to', 'subject', 'text']),
    endpoint: 'POST /email/send', publishes: true,
    guard: (i, ctx) => {
      const s = ctx.settings || {};
      if ((s.doNotContact || []).map((x) => x.toLowerCase()).includes(i.to.toLowerCase())) return `${i.to} is on the do-not-contact list.`;
      if (s.dailyLimit && (s.sentToday || 0) >= s.dailyLimit) return `Daily limit reached (${s.dailyLimit} emails).`;
      return blanks(i.text) || blanks(i.subject);
    },
    example: { to: 'marcus@example.com', subject: 'Quick follow-up from the webinar', text: 'Hi Marcus, thanks for joining Tuesday’s webinar. Want me to send over group pricing?' },
  });
}
