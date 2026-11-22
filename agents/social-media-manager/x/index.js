// X / Twitter (X API v2). Own keys work now; needs a paid API plan for real volume.
import { platform, tool } from '../../../agent-kit/define.js';
import { list, obj, str, url } from '../../../agent-kit/schema.js';
import { getStats, listMessages, sendMessage } from '../_shared.js';

export default platform({
  id: 'x', name: 'X (Twitter)', role: 'social-media-manager',
  connect: ['keys', 'oneClick'], status: 'own-keys',
  notes: ['Posts: 280 characters (links count as 23).', 'The free API plan allows very few posts a month; check the plan before turning on daily posting.'],
  tools: [
    tool({
      name: 'x_create_post',
      description: 'Post on the business’s X account. Optionally reply to another post with reply_to_id.',
      input: obj({
        text: str('The post', { minLength: 1, maxLength: 280 }),
        image_urls: list(url('An image to attach'), 'Images', { maxItems: 4 }),
        reply_to_id: str('Post this as a reply to this post id'),
      }, ['text']),
      endpoint: 'POST /social/x/posts', publishes: true, kind: 'Social post',
      example: { text: 'Open late on Thursdays now, until 7 PM. Book: [link]' },
    }),
    tool({
      name: 'x_list_mentions',
      description: 'List recent posts that mention the business, so you can reply or flag problems.',
      input: obj({ since_hours: { type: 'integer', description: 'Only the last this-many hours', minimum: 1, maximum: 168 } }),
      endpoint: 'GET /social/x/mentions',
      example: { since_hours: 24 },
    }),
    listMessages('x', 'X'),
    sendMessage('x', 'X', { maxLength: 10000 }),
    getStats('x', 'X'),
  ],
});
