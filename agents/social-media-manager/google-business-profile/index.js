// Google Business Profile (the listing on Google Search and Maps).
// Browser agent until Google approves Business Profile API access.
import { platform, tool } from '../../../agent-kit/define.js';
import { int, obj, oneOf, str, url, when } from '../../../agent-kit/schema.js';

export default platform({
  id: 'gbp', name: 'Google Business Profile', role: 'social-media-manager', browserSite: 'gbp',
  connect: ['browser', 'oneClick'], status: 'browser-only',
  notes: [
    'Replies to reviews are public and show under the business on Google. Never share private details.',
    'Google shut down Business Profile chat in 2024, so there are no messages to answer here.',
  ],
  tools: [
    tool({
      name: 'gbp_create_post',
      description: 'Add an update, offer or event to the business’s Google listing.',
      input: obj({
        type: oneOf(['update', 'offer', 'event'], 'Kind of post'),
        text: str('What it says', { minLength: 1, maxLength: 1500 }),
        image_url: url('Optional photo'),
        button: oneOf(['book', 'order', 'learn_more', 'sign_up', 'call'], 'Optional button'),
        button_link: url('Where the button goes'),
        starts: when('For offers and events: start'), ends: when('For offers and events: end'),
      }, ['type', 'text']),
      via: 'browser', publishes: true, kind: 'Listing post',
      guard: (i) => (i.type !== 'update' && (!i.starts || !i.ends) ? 'Offers and events need a start and end.' : null),
      example: { type: 'offer', text: 'New patient special: cleaning + exam for [PRICE].', starts: '2026-11-15T09:00:00-05:00', ends: '2026-11-30T17:00:00-05:00', button: 'book', button_link: 'https://example.com/book' },
    }),
    tool({
      name: 'gbp_list_reviews',
      description: 'List recent Google reviews of the business, newest first.',
      input: obj({ only_unanswered: { type: 'boolean', description: 'Only reviews without a reply' }, max_stars: int('Only reviews with this many stars or fewer', { minimum: 1, maximum: 5 }) }),
      via: 'browser', kind: 'Read reviews',
      example: { only_unanswered: true },
    }),
    tool({
      name: 'gbp_reply_to_review',
      description: 'Reply publicly to a Google review. Thank happy customers; for unhappy ones, apologize and offer to talk offline. Never confirm someone is a patient/customer.',
      input: obj({ review_id: str('The review (from gbp_list_reviews)'), text: str('Your reply', { minLength: 1, maxLength: 4096 }) }, ['review_id', 'text']),
      via: 'browser', publishes: true, kind: 'Review reply',
      example: { review_id: 'r_77', text: 'Thank you for the kind words! We’re so glad you had a great visit.' },
    }),
  ],
});
