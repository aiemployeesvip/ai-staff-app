// YouTube ads. Run inside Google Ads (same connection as google-ads), so they share the monthly cap.
import { platform, tool } from '../../../agent-kit/define.js';
import { list, obj, str, url } from '../../../agent-kit/schema.js';
import { adTools, createAd } from '../_shared.js';

export default platform({
  id: 'youtubeads', name: 'YouTube ads', role: 'paid-ads-manager', uses: 'googleads',
  connect: ['oneClick', 'keys'], status: 'own-keys',
  notes: [
    'Uses the Google Ads connection; the cap is shared with Google Ads.',
    'The API can report on, pause and change budgets of video campaigns. Creating classic video campaigns through the API is limited; new YouTube campaigns are built as Demand Gen (runs on YouTube, Discover and Gmail). Check current Google Ads API support.',
    'The video must already be on YouTube (public or unlisted).',
  ],
  tools: adTools('youtubeads', 'YouTube', {
    campaignTypes: ['demand_gen'],
    extra: [
      createAd('youtubeads', 'YouTube video',
        obj({
          campaign_id: str('The campaign'),
          youtube_video_url: url('The YouTube video to advertise'),
          headlines: list(str('A headline', { minLength: 1, maxLength: 40 }), 'Headlines', { minItems: 1, maxItems: 5 }),
          descriptions: list(str('A description', { minLength: 1, maxLength: 90 }), 'Descriptions', { minItems: 1, maxItems: 5 }),
          final_url: url('Where viewers go when they click'),
        }, ['campaign_id', 'youtube_video_url', 'headlines', 'final_url']),
        { campaign_id: 'c2', youtube_video_url: 'https://www.youtube.com/watch?v=xxxxxxxxxxx', headlines: ['New Patient Special'], descriptions: ['Book online in a minute.'], final_url: 'https://example.com/book' }),
      tool({
        name: 'youtubeads_video_stats',
        description: 'See how YouTube ads perform per video: views, view rate, average watch time, clicks, conversions.',
        input: obj({ days: { type: 'integer', description: 'Last this-many days', minimum: 1, maximum: 90 } }, ['days']),
        endpoint: 'GET /ads/youtubeads/video-stats',
        example: { days: 30 },
      }),
    ],
  }),
});
