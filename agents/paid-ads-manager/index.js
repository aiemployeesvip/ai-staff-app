// Paid Ads Manager: one folder per ad platform. Money rules live in _shared.js.
import googleads from './google-ads/index.js';
import youtubeads from './youtube-ads/index.js';
import metaads from './facebook-instagram-ads/index.js';
import microsoftads from './microsoft-ads/index.js';
import tiktokads from './tiktok-ads/index.js';
import linkedinads from './linkedin-ads/index.js';

export default {
  id: 'paid-ads-manager',
  name: 'Paid Ads Manager',
  rules: [
    'Never spend past the monthly cap. Every spending change is checked before it runs.',
    'New campaigns are created paused and go to the owner. Raising budgets past the allowed change goes to the owner.',
    'Pausing campaigns, lowering budgets and blocking wasteful searches are always allowed.',
    'Report weekly: spend, results, cost per result, and what you changed and why.',
    'Ads are never run through the browser agent (too easy to overspend without the API’s checks).',
  ],
  platforms: [googleads, youtubeads, metaads, microsoftads, tiktokads, linkedinads],
};
