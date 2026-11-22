// Google Ads (Search, Performance Max, Display, Maps). Google Ads API.
// Needs a developer token (Basic access) + OAuth. YouTube campaigns live in the youtube-ads folder.
import { platform, tool } from '../../../agent-kit/define.js';
import { list, obj, oneOf, str, url } from '../../../agent-kit/schema.js';
import { adTools, createAd } from '../_shared.js';

export default platform({
  id: 'googleads', name: 'Google Ads', role: 'paid-ads-manager',
  connect: ['oneClick', 'keys'], status: 'own-keys',
  notes: [
    'The backend should send every change with validate_only first (the Google Ads API supports it) for --live dry runs.',
    'Responsive search ads: up to 15 headlines (30 characters each) and 4 descriptions (90 characters each).',
  ],
  tools: adTools('googleads', 'Google Ads', {
    campaignTypes: ['search', 'performance_max', 'display', 'local'],
    extra: [
      createAd('googleads', 'Google search',
        obj({
          campaign_id: str('The campaign'),
          headlines: list(str('A headline', { minLength: 1, maxLength: 30 }), 'Headlines', { minItems: 3, maxItems: 15 }),
          descriptions: list(str('A description', { minLength: 1, maxLength: 90 }), 'Descriptions', { minItems: 2, maxItems: 4 }),
          final_url: url('Where the ad leads'),
        }, ['campaign_id', 'headlines', 'descriptions', 'final_url']),
        { campaign_id: 'c1', headlines: ['Teeth Whitening Near You', 'Book Online Today', 'New Patient Special'], descriptions: ['Brighter smile in one visit. Friendly team, easy booking.', 'Open late Thursdays. Most insurance accepted.'], final_url: 'https://example.com/whitening' }),
      tool({
        name: 'googleads_add_keywords',
        description: 'Add keywords to a search campaign (phrase or exact match). Goes to the owner when “ask before targeting changes” is on.',
        input: obj({ campaign_id: str('The campaign'), keywords: list(str('A keyword', { maxLength: 80 }), 'Keywords', { minItems: 1, maxItems: 50 }), match: oneOf(['phrase', 'exact', 'broad'], 'Match type') }, ['campaign_id', 'keywords', 'match']),
        endpoint: 'POST /ads/googleads/campaigns/:campaign_id/keywords', spends: true,
        needsApproval: (i, ctx) => ctx.settings?.askFirst?.targeting !== false,
        example: { campaign_id: 'c1', keywords: ['teeth whitening near me', 'dentist [city]'], match: 'phrase' },
      }),
      tool({
        name: 'googleads_add_negative_keywords',
        description: 'Stop ads from showing for searches that waste money (e.g. "free", "jobs"). Always allowed: it only reduces spend.',
        input: obj({ campaign_id: str('The campaign'), keywords: list(str('A keyword to block', { maxLength: 80 }), 'Keywords to block', { minItems: 1, maxItems: 100 }) }, ['campaign_id', 'keywords']),
        endpoint: 'POST /ads/googleads/campaigns/:campaign_id/negative-keywords', needsApproval: () => false,
        example: { campaign_id: 'c1', keywords: ['free', 'jobs', 'school'] },
      }),
      tool({
        name: 'googleads_search_terms',
        description: 'See the actual searches that triggered ads, to find new keywords and wasteful ones.',
        input: obj({ campaign_id: str('The campaign'), days: { type: 'integer', description: 'Last this-many days', minimum: 1, maximum: 90 } }, ['campaign_id']),
        endpoint: 'GET /ads/googleads/campaigns/:campaign_id/search-terms',
        example: { campaign_id: 'c1', days: 14 },
      }),
    ],
  }),
});
