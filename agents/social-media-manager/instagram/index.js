// Instagram (Instagram Graph API, Business or Creator account linked to a Facebook Page).
import { platform, tool } from '../../../agent-kit/define.js';
import { list, obj, oneOf, str, url, when } from '../../../agent-kit/schema.js';
import { getStats, hashtagsUnder, listComments, listMessages, replyToComment, sendMessage } from '../_shared.js';

export default platform({
  id: 'instagram', name: 'Instagram', role: 'social-media-manager',
  connect: ['oneClick', 'keys'], status: 'own-keys',
  notes: [
    'Every post needs a photo or video. Photos must be JPEG through the API.',
    'Captions: up to 2,200 characters and 30 hashtags.',
    'Instagram caps how many posts an app can publish per account per day. Check the current limit in Meta’s docs.',
    'DMs only within 24 hours of the person’s last message.',
  ],
  tools: [
    tool({
      name: 'instagram_create_post',
      description: 'Publish a photo, carousel (2–10 photos/videos) or Reel to the business’s Instagram.',
      input: obj({
        type: oneOf(['photo', 'carousel', 'reel'], 'What kind of post'),
        media_urls: list(url('A JPEG photo or MP4 video'), 'The photo(s) or video, in order', { minItems: 1, maxItems: 10 }),
        caption: str('The caption', { maxLength: 2200 }),
        schedule_at: when('Publish later at this time. Leave out to post now'),
      }, ['type', 'media_urls']),
      endpoint: 'POST /social/instagram/posts', publishes: true, kind: 'Social post',
      guard: (i) => hashtagsUnder(30)(i)
        || (i.type === 'carousel' && i.media_urls.length < 2 ? 'A carousel needs at least 2 items.' : null)
        || (i.type !== 'carousel' && i.media_urls.length > 1 ? `A ${i.type} takes exactly one file.` : null),
      example: { type: 'photo', media_urls: ['https://example.com/smile.jpg'], caption: 'Bright smiles all around this week ✨ #dentist #smile' },
    }),
    listComments('instagram', 'Instagram'),
    replyToComment('instagram', 'Instagram', { maxLength: 2200 }),
    tool({
      name: 'instagram_hide_comment',
      description: 'Hide a spam or abusive comment. Flag real complaints to the owner instead of hiding them.',
      input: obj({ comment_id: str('The comment to hide'), reason: str('Why (saved in the audit log)') }, ['comment_id', 'reason']),
      endpoint: 'POST /social/instagram/comments/:comment_id/hide',
      example: { comment_id: 'c_42', reason: 'Spam account' },
    }),
    listMessages('instagram', 'Instagram'),
    sendMessage('instagram', 'Instagram', { maxLength: 1000, window24h: true }),
    getStats('instagram', 'Instagram'),
  ],
});
