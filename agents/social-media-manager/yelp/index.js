// Yelp for Business. No API for replies, so browser agent only.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, oneOf, str } from '../../../agent-kit/schema.js';

export default platform({
  id: 'yelp', name: 'Yelp', role: 'social-media-manager', browserSite: 'yelp',
  connect: ['browser'], status: 'browser-only',
  notes: ['Yelp lets the business reply publicly or send the reviewer a private message.', 'Never offer anything in exchange for changing a review (against Yelp rules).'],
  tools: [
    tool({
      name: 'yelp_list_reviews',
      description: 'List recent Yelp reviews of the business.',
      input: obj({ only_unanswered: { type: 'boolean', description: 'Only reviews without a reply' } }),
      via: 'browser', kind: 'Read reviews',
      example: { only_unanswered: true },
    }),
    tool({
      name: 'yelp_reply_to_review',
      description: 'Reply to a Yelp review, publicly or as a private message to the reviewer.',
      input: obj({ review_id: str('The review'), how: oneOf(['public', 'private'], 'Public comment or private message'), text: str('Your reply', { minLength: 1, maxLength: 5000 }) }, ['review_id', 'how', 'text']),
      via: 'browser', publishes: true, kind: 'Review reply',
      example: { review_id: 'y_12', how: 'public', text: 'Thanks so much for visiting us!' },
    }),
  ],
});
