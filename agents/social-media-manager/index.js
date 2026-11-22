// Social Media Manager: one folder per platform. Add a platform = add a folder + one line here.
import facebook from './facebook/index.js';
import instagram from './instagram/index.js';
import tiktok from './tiktok/index.js';
import youtube from './youtube/index.js';
import x from './x/index.js';
import linkedin from './linkedin/index.js';
import reddit from './reddit/index.js';
import gbp from './google-business-profile/index.js';
import yelp from './yelp/index.js';
import whatsapp from './whatsapp/index.js';
import fbgroups from './facebook-groups/index.js';

export default {
  id: 'social-media-manager',
  name: 'Social Media Manager',
  rules: [
    'Organic only: never spend money on ads (that is the Paid Ads Manager’s job).',
    'Write in the business’s brand voice from the knowledge base.',
    'Anything public goes to Approvals first when the owner has “ask me first” on.',
    'Flag complaints, legal threats, health/medical questions and press to the owner instead of answering.',
  ],
  platforms: [facebook, instagram, tiktok, youtube, x, linkedin, reddit, gbp, yelp, whatsapp, fbgroups],
};
