// Facebook + Instagram ads (Meta Marketing API). One ad account covers both; choose placements per ad.
import { platform, tool } from '../../../agent-kit/define.js';
import { list, obj, oneOf, str, url } from '../../../agent-kit/schema.js';
import { adTools, createAd } from '../_shared.js';

export default platform({
  id: 'metaads', name: 'Facebook & Instagram ads', role: 'paid-ads-manager',
  connect: ['oneClick', 'keys'], status: 'own-keys',
  notes: [
    'Housing, jobs, credit and some health ads are "special ad categories" with targeting limits. Set special_category or Meta will reject the ad.',
    'The backend should use execution_options=validate_only for --live dry runs.',
  ],
  tools: adTools('metaads', 'Facebook & Instagram', {
    campaignTypes: ['leads', 'traffic', 'engagement', 'awareness', 'sales', 'app_promotion'],
    extra: [
      createAd('metaads', 'Facebook/Instagram',
        obj({
          campaign_id: str('The campaign'),
          primary_text: str('Main text above the image', { minLength: 1, maxLength: 2200 }),
          headline: str('Headline under the image', { maxLength: 255 }),
          media_urls: list(url('Image or video'), 'Images or video', { minItems: 1, maxItems: 10 }),
          call_to_action: oneOf(['BOOK_NOW', 'LEARN_MORE', 'CONTACT_US', 'CALL_NOW', 'SIGN_UP', 'GET_OFFER', 'APPLY_NOW'], 'Button'),
          link: url('Where the button goes'),
          placements: list(oneOf(['facebook_feed', 'instagram_feed', 'instagram_stories', 'instagram_reels', 'facebook_reels', 'messenger'], 'A placement'), 'Where it shows (leave out for automatic)'),
          special_category: oneOf(['none', 'housing', 'employment', 'credit', 'politics'], 'Meta special ad category'),
        }, ['campaign_id', 'primary_text', 'media_urls', 'call_to_action', 'link', 'special_category']),
        { campaign_id: 'm1', primary_text: 'New patients: cleaning + exam for [PRICE] this month.', headline: 'Book your visit', media_urls: ['https://example.com/ad.jpg'], call_to_action: 'BOOK_NOW', link: 'https://example.com/book', special_category: 'none' }),
      tool({
        name: 'metaads_list_leads',
        description: 'Get new leads from Facebook/Instagram lead forms so the team can follow up fast.',
        input: obj({ since_hours: { type: 'integer', description: 'Last this-many hours', minimum: 1, maximum: 720 } }),
        endpoint: 'GET /ads/metaads/leads',
        example: { since_hours: 24 },
      }),
    ],
  }),
});
