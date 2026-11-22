// Facebook Page (Meta Graph API). Connect: one-click after Meta App Review, or the business's own Meta app.
import { platform, tool } from '../../../agent-kit/define.js';
import { list, obj, str, url, when } from '../../../agent-kit/schema.js';
import { getStats, listComments, listMessages, replyToComment, sendMessage } from '../_shared.js';

export default platform({
  id: 'facebook', name: 'Facebook Page', role: 'social-media-manager',
  connect: ['oneClick', 'keys'], status: 'own-keys',
  notes: [
    'Posts as the business Page, never as a person.',
    'Messenger replies are only allowed within 24 hours of the customer’s last message.',
    'Posting in Facebook GROUPS is a different folder (facebook-groups): the API for that was removed.',
  ],
  tools: [
    tool({
      name: 'facebook_create_post',
      description: 'Publish (or schedule) a post on the business’s Facebook Page. Add photos with photo_urls, or a link to share.',
      input: obj({
        text: str('The post text', { minLength: 1, maxLength: 63206 }),
        photo_urls: list(url('A photo to attach (JPG or PNG)'), 'Photos to attach', { maxItems: 10 }),
        link: url('A web page to share with the post'),
        schedule_at: when('Publish later at this time. Leave out to post now'),
      }, ['text']),
      endpoint: 'POST /social/facebook/posts', publishes: true, kind: 'Social post',
      example: { text: 'Fall special! New patients get a cleaning and exam for [PRICE] this month. Book: [link]', photo_urls: ['https://example.com/fall.jpg'] },
    }),
    listComments('facebook', 'Facebook'),
    replyToComment('facebook', 'Facebook', { maxLength: 8000 }),
    tool({
      name: 'facebook_hide_comment',
      description: 'Hide a spam or abusive comment on a Page post (the writer and their friends still see it). Use for spam; flag real complaints to the owner instead of hiding them.',
      input: obj({ comment_id: str('The comment to hide'), reason: str('Why (saved in the audit log)') }, ['comment_id', 'reason']),
      endpoint: 'POST /social/facebook/comments/:comment_id/hide',
      example: { comment_id: 'c_999', reason: 'Spam link' },
    }),
    listMessages('facebook', 'Facebook Messenger'),
    sendMessage('facebook', 'Facebook Messenger', { maxLength: 2000, window24h: true }),
    getStats('facebook', 'Facebook Page'),
  ],
});
