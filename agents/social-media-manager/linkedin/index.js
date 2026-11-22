// LinkedIn company Page. Browser agent until LinkedIn approves the Community Management API.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, str, url } from '../../../agent-kit/schema.js';
import { getStats, listComments, replyToComment } from '../_shared.js';

export default platform({
  id: 'linkedin', name: 'LinkedIn Page', role: 'social-media-manager', browserSite: 'linkedin',
  connect: ['browser', 'oneClick'], status: 'browser-only',
  notes: ['Posts as the company Page (the owner must be a Page admin).', 'LinkedIn is strict about automation: keep it to a few posts a week.', 'Posts up to 3,000 characters.'],
  tools: [
    tool({
      name: 'linkedin_create_post',
      description: 'Publish a post on the business’s LinkedIn company Page.',
      input: obj({ text: str('The post', { minLength: 1, maxLength: 3000 }), image_url: url('Optional image'), link: url('Optional link to share') }, ['text']),
      via: 'browser', publishes: true, kind: 'Social post',
      example: { text: 'We’re proud to welcome Dr. [Name] to our team! [details]' },
    }),
    listComments('linkedin', 'LinkedIn', { via: 'browser' }),
    replyToComment('linkedin', 'LinkedIn', { maxLength: 1250, via: 'browser' }),
    getStats('linkedin', 'LinkedIn Page', { via: 'browser' }),
  ],
});
