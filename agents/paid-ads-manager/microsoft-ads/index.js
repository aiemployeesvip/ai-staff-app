// Microsoft Advertising (Bing, Yahoo, DuckDuckGo). Developer token is self-serve: ready now.
import { platform } from '../../../agent-kit/define.js';
import { list, obj, str, url } from '../../../agent-kit/schema.js';
import { adTools, createAd } from '../_shared.js';

export default platform({
  id: 'microsoftads', name: 'Microsoft Advertising', role: 'paid-ads-manager',
  connect: ['oneClick', 'keys'], status: 'ready',
  notes: ['Campaigns can be imported from Google Ads; prefer that over rebuilding.'],
  tools: adTools('microsoftads', 'Microsoft Advertising', {
    campaignTypes: ['search', 'performance_max', 'audience'],
    extra: [
      createAd('microsoftads', 'Bing search',
        obj({
          campaign_id: str('The campaign'),
          headlines: list(str('A headline', { minLength: 1, maxLength: 30 }), 'Headlines', { minItems: 3, maxItems: 15 }),
          descriptions: list(str('A description', { minLength: 1, maxLength: 90 }), 'Descriptions', { minItems: 2, maxItems: 4 }),
          final_url: url('Where the ad leads'),
        }, ['campaign_id', 'headlines', 'descriptions', 'final_url']),
        { campaign_id: 'b1', headlines: ['Dentist Near You', 'Book Online Today', 'Open Late Thursdays'], descriptions: ['Friendly team, easy booking.', 'Most insurance accepted.'], final_url: 'https://example.com' }),
    ],
  }),
});
