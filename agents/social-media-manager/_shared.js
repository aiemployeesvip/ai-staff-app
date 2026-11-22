// Tool templates most social platforms share. Each platform folder picks the ones it supports
// and sets its own limits. Names are prefixed with the platform so they're unique for the AI.
import { tool } from '../../agent-kit/define.js';
import { int, obj, oneOf, str } from '../../agent-kit/schema.js';

/** via: 'api' or 'browser'. For 'browser', site = the browser-agent site id. */
const viaOpts = (p, via, site) => (via === 'browser' ? { via: 'browser', site: site || p } : { via: 'api' });

export const replyToComment = (p, name, { maxLength = 1000, via = 'api', site } = {}) => tool({
  name: `${p}_reply_to_comment`,
  description: `Reply publicly to a comment on one of the business's ${name} posts. Keep it friendly and short. Never argue; flag complaints to the owner instead.`,
  input: obj({ comment_id: str(`The ${name} comment to reply to (from ${p}_list_comments)`), text: str('Your reply', { minLength: 1, maxLength }) }, ['comment_id', 'text']),
  endpoint: `POST /social/${p}/comments/:comment_id/replies`,
  publishes: true, ...viaOpts(p, via, site), kind: 'Comment reply',
  example: { comment_id: 'c_123', text: 'Thank you so much! See you next week 😊' },
});

export const listComments = (p, name, { via = 'api', site } = {}) => tool({
  name: `${p}_list_comments`,
  description: `List recent comments on the business's ${name} posts, newest first, so you can reply or flag problems.`,
  input: obj({ since_hours: int('Only comments from the last this-many hours', { minimum: 1, maximum: 720 }), only_unanswered: { type: 'boolean', description: 'Only comments nobody from the business has replied to' } }),
  endpoint: `GET /social/${p}/comments`, ...viaOpts(p, via, site), kind: 'Read comments',
  example: { since_hours: 24, only_unanswered: true },
});

export const getStats = (p, name, { via = 'api', site } = {}) => tool({
  name: `${p}_get_stats`,
  description: `Get ${name} reach, engagement and follower numbers for a time period, for the weekly report.`,
  input: obj({ period: oneOf(['day', 'week', 'month'], 'Time period'), post_id: str('Optional: stats for one post only') }, ['period']),
  endpoint: `GET /social/${p}/stats`, ...viaOpts(p, via, site), kind: 'Read stats',
  example: { period: 'week' },
});

export const listMessages = (p, name, { via = 'api', site } = {}) => tool({
  name: `${p}_list_messages`,
  description: `List recent private messages sent to the business on ${name}.`,
  input: obj({ only_unanswered: { type: 'boolean', description: 'Only conversations waiting for a reply' } }),
  endpoint: `GET /social/${p}/messages`, ...viaOpts(p, via, site), kind: 'Read messages',
  example: { only_unanswered: true },
});

export const sendMessage = (p, name, { maxLength = 1000, window24h = false, via = 'api', site } = {}) => tool({
  name: `${p}_send_message`,
  description: `Reply to a private message on ${name}.` + (window24h ? ` ${name} only allows replies within 24 hours of the person's last message; after that, tell the owner.` : ''),
  input: obj({ conversation_id: str(`The ${name} conversation (from ${p}_list_messages)`), text: str('Your message', { minLength: 1, maxLength }) }, ['conversation_id', 'text']),
  endpoint: `POST /social/${p}/messages/:conversation_id`,
  publishes: true, ...viaOpts(p, via, site), kind: 'Private message',
  example: { conversation_id: 'm_456', text: 'Hi! Yes, we have openings Thursday at 10 or 2. Which works?' },
});

export const hashtagsUnder = (max) => (input) => {
  const n = ((input.caption || input.text || '').match(/#\w+/g) || []).length;
  return n > max ? `Too many hashtags (${n}); the limit is ${max}.` : null;
};
