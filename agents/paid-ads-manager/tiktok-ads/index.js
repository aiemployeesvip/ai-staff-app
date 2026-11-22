// TikTok Ads (TikTok Marketing API). Needs TikTok's developer approval: waiting.
import { platform } from '../../../agent-kit/define.js';
import { obj, oneOf, str, url } from '../../../agent-kit/schema.js';
import { adTools, createAd } from '../_shared.js';

export default platform({
  id: 'tiktokads', name: 'TikTok Ads', role: 'paid-ads-manager',
  connect: ['oneClick'], status: 'waiting-approval',
  notes: ['Not usable until TikTok approves our Marketing API app (src/config.js: tiktokads).', 'Ads browser automation is deliberately NOT offered: too easy to overspend.'],
  tools: adTools('tiktokads', 'TikTok', {
    campaignTypes: ['traffic', 'leads', 'video_views', 'reach'],
    extra: [
      createAd('tiktokads', 'TikTok',
        obj({ campaign_id: str('The campaign'), video_url: url('Vertical video'), ad_text: str('Ad text', { minLength: 1, maxLength: 100 }), call_to_action: oneOf(['BOOK_NOW', 'LEARN_MORE', 'CONTACT_US', 'SIGN_UP'], 'Button'), link: url('Where it goes') }, ['campaign_id', 'video_url', 'ad_text', 'link']),
        { campaign_id: 't1', video_url: 'https://example.com/ad.mp4', ad_text: 'Brighter smile in one visit ✨', call_to_action: 'BOOK_NOW', link: 'https://example.com/book' }),
    ],
  }),
});
