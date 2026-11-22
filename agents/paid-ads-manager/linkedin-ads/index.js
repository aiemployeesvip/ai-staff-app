// LinkedIn Ads (LinkedIn Marketing / Advertising API). Needs LinkedIn's approval: waiting.
import { platform } from '../../../agent-kit/define.js';
import { obj, oneOf, str, url } from '../../../agent-kit/schema.js';
import { adTools, createAd } from '../_shared.js';

export default platform({
  id: 'linkedinads', name: 'LinkedIn Ads', role: 'paid-ads-manager',
  connect: ['oneClick'], status: 'waiting-approval',
  notes: ['Not usable until LinkedIn approves our Advertising API app (src/config.js: linkedinads).', 'LinkedIn has high minimum bids; small budgets go fast.'],
  tools: adTools('linkedinads', 'LinkedIn', {
    campaignTypes: ['website_visits', 'lead_generation', 'brand_awareness'],
    extra: [
      createAd('linkedinads', 'LinkedIn',
        obj({ campaign_id: str('The campaign'), intro_text: str('Text above the image', { minLength: 1, maxLength: 600 }), headline: str('Headline', { maxLength: 200 }), image_url: url('Image'), call_to_action: oneOf(['LEARN_MORE', 'SIGN_UP', 'APPLY', 'CONTACT_US'], 'Button'), link: url('Where it goes') }, ['campaign_id', 'intro_text', 'image_url', 'link']),
        { campaign_id: 'l1', intro_text: 'We’re hiring hygienists in [City].', headline: 'Join our team', image_url: 'https://example.com/team.jpg', call_to_action: 'APPLY', link: 'https://example.com/careers' }),
    ],
  }),
});
